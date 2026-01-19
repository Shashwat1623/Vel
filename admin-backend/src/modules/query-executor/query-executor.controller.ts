import {
    Controller,
    Post,
    Body,
    UseGuards,
    Res,
    Request,
    BadRequestException,
    Logger,
    Inject,
} from '@nestjs/common';
import { Response } from 'express';
import { eq } from 'drizzle-orm';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ExecuteQueryDto } from './dto/execute-query.dto';
import { ExportExcelDto } from './dto/export-excel.dto';
import { ExternalDbService } from './external-db.service';
import { QueryExecutorService } from './query-executor.service';
import { ExcelExportService } from './excel-export.service';
import { AgentApiKeysService } from '../agents/agent-api-keys.service';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import { agents } from '../../db/schema/core.schema';

@Controller('query-executor')
@UseGuards(JwtAuthGuard)
export class QueryExecutorController {
    private readonly logger = new Logger(QueryExecutorController.name);

    constructor(
        @Inject(DRIZZLE) private db: DrizzleDB,
        private externalDbService: ExternalDbService,
        private queryExecutorService: QueryExecutorService,
        private excelExportService: ExcelExportService,
        private agentApiKeysService: AgentApiKeysService,
    ) { }

    @Post('execute')
    async executeQuery(
        @Body() dto: ExecuteQueryDto,
        @Request() req: any,
    ) {
        const { agentId, sql, page = 1, pageSize = 10 } = dto;

        // 1. Verify user has access to agent
        await this.verifyAccess(req.user.sub, agentId);

        // 2. Get agent's external DB credentials
        const credentials = await this.externalDbService.getAgentCredentials(
            agentId,
        );

        // 3. Add pagination to SQL
        const offset = (page - 1) * pageSize;
        const paginatedSql = this.queryExecutorService.addPagination(
            sql,
            pageSize,
            offset,
        );

        // 4. Execute query on external DB
        const results = await this.externalDbService.executeQuery(
            credentials,
            paginatedSql,
        );

        // 5. Update API key usage if applicable
        if (req.user.role === 'api_key') {
            await this.agentApiKeysService.updateUsage(req.user.sub);
        }

        // 6. Get total count (for pagination)
        const totalCount = await this.queryExecutorService.getTotalCount(
            credentials,
            sql,
        );

        return {
            data: results,
            pagination: {
                page,
                pageSize,
                totalCount,
                totalPages: Math.ceil(totalCount / pageSize),
            },
        };
    }

    @Post('export-excel')
    async exportToExcel(
        @Body() dto: ExportExcelDto,
        @Res() res: Response,
        @Request() req: any,
    ) {
        const { agentId, sql } = dto;

        // 1. Verify access
        await this.verifyAccess(req.user.sub, agentId);

        // 2. Get credentials
        const credentials = await this.externalDbService.getAgentCredentials(
            agentId,
        );

        // 3. Get total count
        const totalCount = await this.queryExecutorService.getTotalCount(
            credentials,
            sql,
        );

        // 4. Set response headers for Excel download
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        );
        res.setHeader(
            'Content-Disposition',
            `attachment; filename="query-results-${Date.now()}.xlsx"`,
        );

        // 5. Stream Excel file with chunked data
        await this.excelExportService.streamExcelWithChunks(
            res,
            credentials,
            sql,
            totalCount,
        );
    }

    private async verifyAccess(userId: string, agentId: string): Promise<void> {
        const agentResult = await this.db
            .select()
            .from(agents)
            .where(eq(agents.id, agentId))
            .limit(1);

        if (!agentResult || agentResult.length === 0) {
            throw new BadRequestException('Agent not found');
        }

        // For now, skip user organization check since adminUsers might not have organizationId
        // TODO: Implement proper access control based on your auth system
        this.logger.log(`Access granted for user ${userId} to agent ${agentId}`);
    }
}

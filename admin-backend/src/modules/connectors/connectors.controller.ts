import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { ConnectorsService } from './connectors.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CreateConnectorDto,
  UpdateConnectorDto,
  TestConnectorDto,
  ConnectorResponseDto,
  TestConnectorResultDto,
  PaginatedConnectorsDto,
} from './dto';

@ApiTags('connectors')
@Controller('agents/:agentId/connectors')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ConnectorsController {
  constructor(private readonly connectorsService: ConnectorsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new connector' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiResponse({
    status: 201,
    description: 'Connector created successfully',
    type: ConnectorResponseDto,
  })
  @ApiResponse({ status: 409, description: 'Connector name already exists' })
  async create(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: CreateConnectorDto,
  ): Promise<ConnectorResponseDto> {
    return this.connectorsService.create(agentId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List connectors for an agent' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiQuery({
    name: 'connectorType',
    required: false,
    enum: [
      'database',
      'rest_api',
      'graphql',
      'email',
      'slack',
      'whatsapp',
      'sms',
      'calendar',
      'storage',
      'custom',
    ],
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({
    status: 200,
    description: 'List of connectors',
    type: PaginatedConnectorsDto,
  })
  async findAll(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Query() query: { connectorType?: string; page?: string; limit?: string },
  ): Promise<PaginatedConnectorsDto> {
    return this.connectorsService.findAll(agentId, {
      connectorType: query.connectorType,
      page: query.page ? parseInt(query.page) : undefined,
      limit: query.limit ? parseInt(query.limit) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get connector details' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Connector ID' })
  @ApiResponse({
    status: 200,
    description: 'Connector details',
    type: ConnectorResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Connector not found' })
  async findOne(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ConnectorResponseDto> {
    return this.connectorsService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update connector' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Connector ID' })
  @ApiResponse({
    status: 200,
    description: 'Connector updated',
    type: ConnectorResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Connector not found' })
  @ApiResponse({ status: 409, description: 'Connector name already exists' })
  async update(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateConnectorDto,
  ): Promise<ConnectorResponseDto> {
    return this.connectorsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete connector' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Connector ID' })
  @ApiResponse({ status: 204, description: 'Connector deleted' })
  @ApiResponse({ status: 404, description: 'Connector not found' })
  async delete(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.connectorsService.delete(id);
  }

  @Post(':id/test')
  @ApiOperation({ summary: 'Test connector connection' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Connector ID' })
  @ApiResponse({
    status: 200,
    description: 'Connection test result',
    type: TestConnectorResultDto,
  })
  @ApiResponse({ status: 404, description: 'Connector not found' })
  async testConnection(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TestConnectorDto,
  ): Promise<TestConnectorResultDto> {
    return this.connectorsService.testConnection(id, dto);
  }
}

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
  Request,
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
import { WorkflowsService } from './workflows.service';
import { WorkflowValidationService } from './workflow-validation.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CreateWorkflowDto,
  UpdateWorkflowDto,
  CloneWorkflowDto,
  CreateWorkflowNodeDto,
  UpdateWorkflowNodeDto,
  CreateWorkflowEdgeDto,
  UpdateWorkflowEdgeDto,
  SaveGraphDto,
  WorkflowResponseDto,
  WorkflowWithGraphResponseDto,
  PaginatedWorkflowsDto,
  ValidationResultDto,
} from './dto';

@ApiTags('workflows')
@Controller('agents/:agentId/workflows')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class WorkflowsController {
  constructor(
    private readonly workflowsService: WorkflowsService,
    private readonly validationService: WorkflowValidationService,
  ) { }

  // ============================================
  // WORKFLOW CRUD
  // ============================================

  @Post()
  @ApiOperation({ summary: 'Create a new workflow' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiResponse({
    status: 201,
    description: 'Workflow created successfully',
    type: WorkflowWithGraphResponseDto,
  })
  async create(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: CreateWorkflowDto,
    @Request() req: any,
  ) {
    return this.workflowsService.create(agentId, dto, req.user.sub);
  }

  @Get()
  @ApiOperation({ summary: 'List workflows for an agent' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiQuery({ name: 'status', required: false, enum: ['draft', 'testing', 'published', 'archived'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({
    status: 200,
    description: 'List of workflows',
    type: PaginatedWorkflowsDto,
  })
  async findAll(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Query() query: { status?: string; page?: string; limit?: string },
  ) {
    return this.workflowsService.findAll(agentId, {
      status: query.status,
      page: query.page ? parseInt(query.page) : undefined,
      limit: query.limit ? parseInt(query.limit) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get workflow with nodes and edges' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow details with graph',
    type: WorkflowWithGraphResponseDto,
  })
  async findOne(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update workflow metadata' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow updated',
    type: WorkflowWithGraphResponseDto,
  })
  async update(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkflowDto,
  ) {
    return this.workflowsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete workflow' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({ status: 204, description: 'Workflow deleted' })
  async delete(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.workflowsService.delete(id);
  }

  // ============================================
  // WORKFLOW LIFECYCLE
  // ============================================

  @Post(':id/validate')
  @ApiOperation({ summary: 'Validate workflow DAG structure' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Validation result',
    type: ValidationResultDto,
  })
  async validate(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.validationService.validateWorkflow(id);
  }

  @Post(':id/publish')
  @ApiOperation({ summary: 'Publish workflow (makes it active)' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow published',
    type: WorkflowResponseDto,
  })
  async publish(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.publish(id);
  }

  @Post(':id/archive')
  @ApiOperation({ summary: 'Archive workflow' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow archived',
    type: WorkflowResponseDto,
  })
  async archive(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.archive(id);
  }

  @Post(':id/unpublish')
  @ApiOperation({ summary: 'Unpublish workflow (sets status back to draft)' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow unpublished',
    type: WorkflowResponseDto,
  })
  async unpublish(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.unpublish(id);
  }

  @Post(':id/clone')
  @ApiOperation({ summary: 'Clone workflow' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 201,
    description: 'Workflow cloned',
    type: WorkflowWithGraphResponseDto,
  })
  async clone(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CloneWorkflowDto,
    @Request() req: any,
  ) {
    return this.workflowsService.clone(id, dto, req.user.sub);
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicate workflow (alias for clone)' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 201,
    description: 'Workflow duplicated',
    type: WorkflowWithGraphResponseDto,
  })
  async duplicate(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CloneWorkflowDto,
    @Request() req: any,
  ) {
    return this.workflowsService.clone(id, dto, req.user.sub);
  }

  @Post(':id/testing')
  @ApiOperation({ summary: 'Set workflow to testing status' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow set to testing',
    type: WorkflowResponseDto,
  })
  async setToTesting(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.setToTesting(id);
  }

  @Post(':id/set-latest')
  @ApiOperation({ summary: 'Set workflow as latest (default) for agent' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow set as latest',
    type: WorkflowResponseDto,
  })
  async setAsLatest(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.setAsLatest(id);
  }

  @Get(':id/versions')
  @ApiOperation({ summary: 'Get workflow version history' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Version history',
  })
  async getVersions(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.getVersions(id);
  }

  // ============================================
  // GRAPH OPERATIONS
  // ============================================

  @Get(':id/graph')
  @ApiOperation({ summary: 'Get workflow graph (nodes and edges)' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Workflow graph',
  })
  async getGraph(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workflowsService.getGraph(id);
  }

  @Put(':id/graph')
  @ApiOperation({ summary: 'Save entire graph (nodes and edges)' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({
    status: 200,
    description: 'Graph saved',
    type: WorkflowWithGraphResponseDto,
  })
  async saveGraph(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveGraphDto,
  ) {
    return this.workflowsService.saveGraph(id, dto);
  }

  // ============================================
  // NODE OPERATIONS
  // ============================================

  @Post(':id/nodes')
  @ApiOperation({ summary: 'Add a node to workflow' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({ status: 201, description: 'Node created' })
  async addNode(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateWorkflowNodeDto,
  ) {
    return this.workflowsService.addNode(id, dto);
  }

  @Put(':id/nodes/:nodeId')
  @ApiOperation({ summary: 'Update a node' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiParam({ name: 'nodeId', description: 'Node ID' })
  @ApiResponse({ status: 200, description: 'Node updated' })
  async updateNode(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('nodeId', ParseUUIDPipe) nodeId: string,
    @Body() dto: UpdateWorkflowNodeDto,
  ) {
    return this.workflowsService.updateNode(nodeId, dto);
  }

  @Delete(':id/nodes/:nodeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a node' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiParam({ name: 'nodeId', description: 'Node ID' })
  @ApiResponse({ status: 204, description: 'Node deleted' })
  async deleteNode(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('nodeId', ParseUUIDPipe) nodeId: string,
  ) {
    await this.workflowsService.deleteNode(nodeId);
  }

  // ============================================
  // EDGE OPERATIONS
  // ============================================

  @Post(':id/edges')
  @ApiOperation({ summary: 'Add an edge to workflow' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiResponse({ status: 201, description: 'Edge created' })
  async addEdge(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateWorkflowEdgeDto,
  ) {
    return this.workflowsService.addEdge(id, dto);
  }

  @Put(':id/edges/:edgeId')
  @ApiOperation({ summary: 'Update an edge' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiParam({ name: 'edgeId', description: 'Edge ID' })
  @ApiResponse({ status: 200, description: 'Edge updated' })
  async updateEdge(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('edgeId', ParseUUIDPipe) edgeId: string,
    @Body() dto: UpdateWorkflowEdgeDto,
  ) {
    return this.workflowsService.updateEdge(edgeId, dto);
  }

  @Delete(':id/edges/:edgeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an edge' })
  @ApiParam({ name: 'agentId', description: 'Agent ID' })
  @ApiParam({ name: 'id', description: 'Workflow ID' })
  @ApiParam({ name: 'edgeId', description: 'Edge ID' })
  @ApiResponse({ status: 204, description: 'Edge deleted' })
  async deleteEdge(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('edgeId', ParseUUIDPipe) edgeId: string,
  ) {
    await this.workflowsService.deleteEdge(edgeId);
  }
}

import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { NodeTypesService } from './node-types.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NodeTypeResponseDto, NodeTypeByCategoryDto } from './dto';

@ApiTags('node-types')
@Controller('node-types')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class NodeTypesController {
  constructor(private readonly nodeTypesService: NodeTypesService) {}

  @Get()
  @ApiOperation({ summary: 'List all active node types' })
  @ApiResponse({
    status: 200,
    description: 'List of all active node types',
    type: [NodeTypeResponseDto],
  })
  async findAll(): Promise<NodeTypeResponseDto[]> {
    return this.nodeTypesService.findAll();
  }

  @Get('mvp')
  @ApiOperation({ summary: 'List MVP node types only' })
  @ApiResponse({
    status: 200,
    description: 'List of MVP node types',
    type: [NodeTypeResponseDto],
  })
  async findMvp(): Promise<NodeTypeResponseDto[]> {
    return this.nodeTypesService.findMvp();
  }

  @Get('categories')
  @ApiOperation({ summary: 'List node types grouped by category' })
  @ApiResponse({
    status: 200,
    description: 'Node types grouped by category',
    type: [NodeTypeByCategoryDto],
  })
  async findByCategory(): Promise<NodeTypeByCategoryDto[]> {
    return this.nodeTypesService.findByCategory();
  }

  @Get(':nodeType')
  @ApiOperation({ summary: 'Get single node type detail' })
  @ApiParam({ name: 'nodeType', description: 'Node type identifier (e.g., chat_trigger)' })
  @ApiResponse({
    status: 200,
    description: 'Node type details',
    type: NodeTypeResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Node type not found' })
  async findOne(@Param('nodeType') nodeType: string): Promise<NodeTypeResponseDto> {
    return this.nodeTypesService.findOne(nodeType);
  }
}

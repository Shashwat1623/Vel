import { PartialType } from '@nestjs/mapped-types';
import { CreateAgentTypeDto } from './create-agent-type.dto';

export class UpdateAgentTypeDto extends PartialType(CreateAgentTypeDto) { }

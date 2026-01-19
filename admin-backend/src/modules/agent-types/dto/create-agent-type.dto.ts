import { IsString, IsOptional, IsBoolean, MaxLength, MinLength, Matches } from 'class-validator';

export class CreateAgentTypeDto {
    @IsString()
    @MinLength(2)
    @MaxLength(50)
    @Matches(/^[A-Z_]+$/, { message: 'Code must be uppercase with underscores only' })
    code: string;

    @IsString()
    @MinLength(2)
    @MaxLength(100)
    name: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}

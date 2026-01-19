import { IsString, IsNotEmpty, IsOptional, Matches, MinLength, IsEmail, IsArray, IsIn } from 'class-validator';

export class CreateOrganizationDto {
    @IsString()
    @IsNotEmpty()
    @MinLength(2)
    name: string;

    @IsString()
    @IsNotEmpty()
    @Matches(/^[a-z0-9-]+$/, { message: 'Slug must contain only lowercase letters, numbers, and hyphens' })
    slug: string;

    // SA-001: Billing Info
    @IsOptional()
    @IsEmail()
    billingEmail?: string;

    @IsOptional()
    @IsString()
    billingCompany?: string;

    @IsOptional()
    @IsString()
    @IsIn(['free', 'starter', 'professional', 'enterprise'])
    subscriptionTier?: string;

    // SA-002: Allowed Agent Types
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    allowedAgentTypes?: string[];
}

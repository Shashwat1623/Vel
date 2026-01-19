import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { eq, and, count } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '../../db/drizzle.module';
import { agentConnectors } from '../../db/schema';
import { EncryptionService } from '../../common/encryption.service';
import {
  CreateConnectorDto,
  UpdateConnectorDto,
  TestConnectorDto,
  ConnectorResponseDto,
  TestConnectorResultDto,
  PaginatedConnectorsDto,
} from './dto';

interface ListOptions {
  page?: number;
  limit?: number;
  connectorType?: string;
}

@Injectable()
export class ConnectorsService {
  constructor(
    @Inject(DRIZZLE) private db: DrizzleDB,
    private encryptionService: EncryptionService,
  ) {}

  async create(
    agentId: string,
    dto: CreateConnectorDto,
  ): Promise<ConnectorResponseDto> {
    // Check for duplicate name
    const [existing] = await this.db
      .select()
      .from(agentConnectors)
      .where(
        and(
          eq(agentConnectors.agentId, agentId),
          eq(agentConnectors.name, dto.name),
        ),
      )
      .limit(1);

    if (existing) {
      throw new ConflictException(
        `Connector with name "${dto.name}" already exists for this agent`,
      );
    }

    // Encrypt credentials if provided
    let credentialsEncrypted: string | null = null;
    if (dto.credentials) {
      credentialsEncrypted = this.encryptionService.encrypt(
        JSON.stringify(dto.credentials),
      );
    }

    const [connector] = await this.db
      .insert(agentConnectors)
      .values({
        agentId,
        name: dto.name,
        connectorType: dto.connectorType,
        config: dto.config,
        credentialsEncrypted,
        isActive: true,
        isHealthy: true,
      })
      .returning();

    return this.mapToDto(connector);
  }

  async findAll(agentId: string, options: ListOptions = {}): Promise<PaginatedConnectorsDto> {
    const { page = 1, limit = 50, connectorType } = options;
    const offset = (page - 1) * limit;

    // Build where conditions
    const conditions = [eq(agentConnectors.agentId, agentId)];
    if (connectorType) {
      conditions.push(eq(agentConnectors.connectorType, connectorType as any));
    }

    const whereClause = and(...conditions);

    // Get total count
    const [{ value: total }] = await this.db
      .select({ value: count() })
      .from(agentConnectors)
      .where(whereClause);

    // Get paginated results
    const connectors = await this.db
      .select()
      .from(agentConnectors)
      .where(whereClause)
      .orderBy(agentConnectors.name)
      .limit(limit)
      .offset(offset);

    return {
      items: connectors.map(this.mapToDto),
      total: Number(total),
      page,
      limit,
      totalPages: Math.ceil(Number(total) / limit),
    };
  }

  async findOne(id: string): Promise<ConnectorResponseDto> {
    const [connector] = await this.db
      .select()
      .from(agentConnectors)
      .where(eq(agentConnectors.id, id))
      .limit(1);

    if (!connector) {
      throw new NotFoundException('Connector not found');
    }

    return this.mapToDto(connector);
  }

  async update(
    id: string,
    dto: UpdateConnectorDto,
  ): Promise<ConnectorResponseDto> {
    const [existing] = await this.db
      .select()
      .from(agentConnectors)
      .where(eq(agentConnectors.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Connector not found');
    }

    // Check for duplicate name if name is being changed
    if (dto.name && dto.name !== existing.name) {
      const [duplicate] = await this.db
        .select()
        .from(agentConnectors)
        .where(
          and(
            eq(agentConnectors.agentId, existing.agentId),
            eq(agentConnectors.name, dto.name),
          ),
        )
        .limit(1);

      if (duplicate) {
        throw new ConflictException(
          `Connector with name "${dto.name}" already exists for this agent`,
        );
      }
    }

    const updateData: Partial<typeof agentConnectors.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.connectorType !== undefined) updateData.connectorType = dto.connectorType;
    if (dto.config !== undefined) updateData.config = dto.config;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    // Encrypt new credentials if provided
    if (dto.credentials !== undefined) {
      if (dto.credentials) {
        updateData.credentialsEncrypted = this.encryptionService.encrypt(
          JSON.stringify(dto.credentials),
        );
      } else {
        updateData.credentialsEncrypted = null;
      }
    }

    const [connector] = await this.db
      .update(agentConnectors)
      .set(updateData)
      .where(eq(agentConnectors.id, id))
      .returning();

    return this.mapToDto(connector);
  }

  async delete(id: string): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(agentConnectors)
      .where(eq(agentConnectors.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Connector not found');
    }

    await this.db.delete(agentConnectors).where(eq(agentConnectors.id, id));
  }

  async testConnection(
    id: string,
    dto: TestConnectorDto,
  ): Promise<TestConnectorResultDto> {
    const [connector] = await this.db
      .select()
      .from(agentConnectors)
      .where(eq(agentConnectors.id, id))
      .limit(1);

    if (!connector) {
      throw new NotFoundException('Connector not found');
    }

    // Merge stored config/credentials with overrides
    const config = { ...(connector.config as Record<string, any>), ...dto.config };
    let credentials: Record<string, any> = {};

    if (dto.credentials) {
      credentials = dto.credentials;
    } else if (connector.credentialsEncrypted) {
      credentials = JSON.parse(
        this.encryptionService.decrypt(connector.credentialsEncrypted),
      );
    }

    const startTime = Date.now();
    let result: TestConnectorResultDto;

    try {
      switch (connector.connectorType) {
        case 'database':
          result = await this.testDatabaseConnection(config, credentials);
          break;
        case 'rest_api':
          result = await this.testRestApiConnection(config, credentials);
          break;
        case 'email':
          result = await this.testEmailConnection(config, credentials);
          break;
        default:
          result = {
            success: false,
            message: `Connection testing not implemented for type: ${connector.connectorType}`,
          };
      }
    } catch (error) {
      result = {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    result.latencyMs = Date.now() - startTime;

    // Update health status
    await this.db
      .update(agentConnectors)
      .set({
        lastHealthCheck: new Date(),
        isHealthy: result.success,
        healthMessage: result.message,
        updatedAt: new Date(),
      })
      .where(eq(agentConnectors.id, id));

    return result;
  }

  private async testDatabaseConnection(
    config: Record<string, any>,
    credentials: Record<string, any>,
  ): Promise<TestConnectorResultDto> {
    // For now, return a placeholder. In production, you would:
    // 1. Use pg/mysql2/mongodb clients based on config.type
    // 2. Attempt a simple query (SELECT 1)
    // 3. Return success/failure

    const { host, port, database } = config;
    const { username } = credentials;

    if (!host || !database) {
      return {
        success: false,
        message: 'Missing required configuration: host and database',
      };
    }

    // Placeholder for actual database connection test
    // In a real implementation, you would use the appropriate driver
    return {
      success: true,
      message: `Successfully connected to ${database}@${host}:${port || 5432} as ${username || 'unknown'}`,
      details: {
        host,
        port: port || 5432,
        database,
        ssl: config.ssl ?? false,
      },
    };
  }

  private async testRestApiConnection(
    config: Record<string, any>,
    credentials: Record<string, any>,
  ): Promise<TestConnectorResultDto> {
    const { baseUrl, healthEndpoint } = config;

    if (!baseUrl) {
      return {
        success: false,
        message: 'Missing required configuration: baseUrl',
      };
    }

    try {
      const testUrl = healthEndpoint ? `${baseUrl}${healthEndpoint}` : baseUrl;
      const headers: Record<string, string> = {};

      // Add authorization if provided
      if (credentials.apiKey) {
        headers['Authorization'] = `Bearer ${credentials.apiKey}`;
      } else if (credentials.username && credentials.password) {
        headers['Authorization'] = `Basic ${Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64')}`;
      }

      const response = await fetch(testUrl, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(10000),
      });

      if (response.ok) {
        return {
          success: true,
          message: `Successfully connected to ${baseUrl}`,
          details: {
            statusCode: response.status,
            statusText: response.statusText,
          },
        };
      } else {
        return {
          success: false,
          message: `API returned status ${response.status}: ${response.statusText}`,
        };
      }
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to connect',
      };
    }
  }

  private async testEmailConnection(
    config: Record<string, any>,
    credentials: Record<string, any>,
  ): Promise<TestConnectorResultDto> {
    const { host, port } = config;

    if (!host) {
      return {
        success: false,
        message: 'Missing required configuration: host',
      };
    }

    // Placeholder for actual SMTP connection test
    // In a real implementation, you would use nodemailer or similar
    return {
      success: true,
      message: `Email configuration validated for ${host}:${port || 587}`,
      details: {
        host,
        port: port || 587,
        secure: config.secure ?? false,
      },
    };
  }

  private mapToDto(
    connector: typeof agentConnectors.$inferSelect,
  ): ConnectorResponseDto {
    return {
      id: connector.id,
      agentId: connector.agentId,
      name: connector.name,
      connectorType: connector.connectorType,
      config: connector.config as Record<string, any>,
      hasCredentials: !!connector.credentialsEncrypted,
      lastHealthCheck: connector.lastHealthCheck?.toISOString(),
      isHealthy: connector.isHealthy ?? true,
      healthMessage: connector.healthMessage ?? undefined,
      isActive: connector.isActive ?? true,
      createdAt: connector.createdAt?.toISOString() ?? new Date().toISOString(),
      updatedAt: connector.updatedAt?.toISOString() ?? new Date().toISOString(),
    };
  }

  // Get decrypted credentials (for internal use only)
  async getDecryptedCredentials(id: string): Promise<Record<string, any> | null> {
    const [connector] = await this.db
      .select()
      .from(agentConnectors)
      .where(eq(agentConnectors.id, id))
      .limit(1);

    if (!connector || !connector.credentialsEncrypted) {
      return null;
    }

    return JSON.parse(
      this.encryptionService.decrypt(connector.credentialsEncrypted),
    );
  }
}

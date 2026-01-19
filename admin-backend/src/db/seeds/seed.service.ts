import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common';
import { DRIZZLE, DrizzleDB } from '../drizzle.module';
import { adminUsers, agentTypes } from '../schema';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';

@Injectable()
export class SeedService implements OnModuleInit {
    private readonly logger = new Logger(SeedService.name);

    constructor(@Inject(DRIZZLE) private db: DrizzleDB) {
        this.logger.log('SeedService initialized');
    }

    async onModuleInit() {
        this.logger.log('SeedService onModuleInit called');
        await this.seedAdmin();
        await this.seedDefaultAgentTypes();
    }

    async seedAdmin() {
        this.logger.log('Starting seedAdmin...');
        try {
            const email = 'admin@platform.local';
            this.logger.log(`Checking for existing user with email: ${email}`);

            const existingUser = await this.db
                .select()
                .from(adminUsers)
                .where(eq(adminUsers.email, email))
                .limit(1);

            this.logger.log(`Found ${existingUser.length} existing users`);

            if (existingUser.length === 0) {
                this.logger.log(`Seeding default admin user: ${email}`);
                const salt = await bcrypt.genSalt(12);
                const passwordHash = await bcrypt.hash('SecureAdmin123!', salt);

                await this.db.insert(adminUsers).values({
                    email,
                    passwordHash,
                    role: 'super_admin',
                    firstName: 'System',
                    lastName: 'Admin',
                    isActive: true,
                });
                this.logger.log('Default admin user created successfully');
            }
        } catch (error) {
            this.logger.error('Failed to seed admin user', error);
        }
    }

    async seedDefaultAgentTypes() {
        this.logger.log('Starting seedDefaultAgentTypes...');
        try {
            const defaultTypes = [
                { code: 'INTAKE', name: 'Intake Agent', description: 'Handles initial user requests and directs them to appropriate resources.' },
                { code: 'HELP_DESK', name: 'Help Desk Agent', description: 'Answers questions using RAG and available tools.' },
                { code: 'TRAINING', name: 'Training Agent', description: 'Simulates scenarios for user training purposes.' },
            ];

            for (const type of defaultTypes) {
                const existing = await this.db
                    .select()
                    .from(agentTypes)
                    .where(eq(agentTypes.code, type.code))
                    .limit(1);

                if (existing.length === 0) {
                    await this.db.insert(agentTypes).values(type);
                    this.logger.log(`Seeded agent type: ${type.code}`);
                }
            }
            this.logger.log('Default agent types seeded successfully');
        } catch (error) {
            this.logger.error('Failed to seed agent types', error);
        }
    }
}

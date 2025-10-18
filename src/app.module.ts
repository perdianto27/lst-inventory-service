import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';

import { LoggerMiddleware } from './common/logger.middleware';

import { InventoryModule } from './inventory/inventory.module';
import { RabbitmqService } from './rabbitmq/rabbitmq.service';
import { PrismaService } from './prisma/prisma.service';

@Module({
  imports: [InventoryModule],
  controllers: [AppController],
  providers: [AppService, RabbitmqService, PrismaService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}

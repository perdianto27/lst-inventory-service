import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  providers: [InventoryService, RabbitmqService, PrismaService],
  exports: [InventoryService], // optional, kalau ingin dipakai di module lain
})
export class InventoryModule {}

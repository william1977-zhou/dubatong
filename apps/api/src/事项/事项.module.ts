import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { 事项 } from './事项.entity';
import { 事项Service } from './事项.service';
import { 事项Controller } from './事项.controller';

@Module({
  imports: [TypeOrmModule.forFeature([事项])],
  controllers: [事项Controller],
  providers: [事项Service],
  exports: [事项Service],
})
export class 事项Module {}

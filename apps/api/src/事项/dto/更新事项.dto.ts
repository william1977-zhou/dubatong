import { PartialType } from '@nestjs/mapped-types';
import { 创建事项Dto } from './创建事项.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { 事项状态 } from '../事项.entity';

export class 更新事项Dto extends PartialType(创建事项Dto) {
  @IsEnum(事项状态)
  @IsOptional()
  状态?: 事项状态;
}

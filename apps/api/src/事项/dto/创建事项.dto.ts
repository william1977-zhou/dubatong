import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  IsDateString,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { 紧急度, 来源 } from '../事项.entity';

export class 创建事项Dto {
  @IsString()
  标题: string;

  @IsString()
  @IsOptional()
  描述?: string;

  @IsEnum(紧急度)
  @IsOptional()
  紧急度?: 紧急度;

  @IsString()
  负责人: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  协作人?: string[];

  @IsDateString()
  @IsOptional()
  截止日期?: string;

  /** JSON string of 任务子项[] */
  @IsString()
  @IsOptional()
  任务计划?: string;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  进度?: number;

  @IsString()
  @IsOptional()
  验收标准?: string;

  @IsEnum(来源)
  @IsOptional()
  来源?: 来源;

  @IsString()
  @IsOptional()
  部门?: string;

  /** JSON string of 附件[] */
  @IsString()
  @IsOptional()
  附件?: string;
}

import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query,
} from '@nestjs/common';
import { 事项Service } from './事项.service';
import { 创建事项Dto } from './dto/创建事项.dto';
import { 更新事项Dto } from './dto/更新事项.dto';
import { Public } from '../auth/public.decorator';

@Controller('api/items')
export class 事项Controller {
  constructor(private readonly 事项Service: 事项Service) {}

  @Post()
  创建(@Body() 创建Dto: 创建事项Dto) {
    return this.事项Service.创建(创建Dto);
  }

  @Get()
  查找所有(
    @Query('状态') 状态?: string,
    @Query('部门') 部门?: string,
    @Query('负责人') 负责人?: string,
    @Query('紧急度') 紧急度?: string,
    @Query('截止日期开始') 截止日期开始?: string,
    @Query('截止日期结束') 截止日期结束?: string,
    @Query('标题') 标题?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.事项Service.查找所有({
      状态, 部门, 负责人, 紧急度, 截止日期开始, 截止日期结束, 标题,
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 50,
    });
  }

  @Get('stats')
  统计(@Query('部门') 部门?: string) {
    return this.事项Service.统计(部门);
  }

  @Get(':id')
  查找One(@Param('id') id: string) {
    return this.事项Service.查找One(id);
  }

  @Patch(':id')
  更新(@Param('id') id: string, @Body() 更新Dto: 更新事项Dto) {
    return this.事项Service.更新(id, 更新Dto);
  }

  @Post(':id/submit')
  提交验收(@Param('id') id: string) {
    return this.事项Service.提交验收(id);
  }

  @Post(':id/review')
  审核(
    @Param('id') id: string,
    @Body() body: {
      通过: boolean;
      质量评分?: number;
      验收意见?: string;
      验收子项?: string;
    },
  ) {
    return this.事项Service.审核(
      id, body.通过, body.质量评分, body.验收意见, body.验收子项,
    );
  }

  @Delete(':id')
  删除(@Param('id') id: string) {
    return this.事项Service.删除(id);
  }
}

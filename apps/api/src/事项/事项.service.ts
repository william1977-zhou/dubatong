import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { 事项, 事项状态 } from './事项.entity';
import { 创建事项Dto } from './dto/创建事项.dto';
import { 更新事项Dto } from './dto/更新事项.dto';

@Injectable()
export class 事项Service {
  constructor(
    @InjectRepository(事项)
    private readonly 事项Repo: Repository<事项>,
  ) {}

  async 创建(创建Dto: 创建事项Dto): Promise<事项> {
    const item = this.事项Repo.create(创建Dto);
    return this.事项Repo.save(item);
  }

  async 查找所有(filters: {
    状态?: string;
    部门?: string;
    负责人?: string;
    紧急度?: string;
    截止日期开始?: string;
    截止日期结束?: string;
    标题?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: 事项[]; total: number; page: number; pageSize: number }> {
    const query = this.事项Repo.createQueryBuilder('item');

    if (filters.状态) {
      query.andWhere('item.状态 = :status', { status: filters.状态 });
    }
    if (filters.部门) {
      query.andWhere('item.部门 = :dept', { dept: filters.部门 });
    }
    if (filters.负责人) {
      query.andWhere('item.负责人 = :assignee', { assignee: filters.负责人 });
    }
    if (filters.紧急度) {
      query.andWhere('item.紧急度 = :urgency', { urgency: filters.紧急度 });
    }
    if (filters.截止日期开始) {
      query.andWhere('item.截止日期 >= :startDate', { startDate: filters.截止日期开始 });
    }
    if (filters.截止日期结束) {
      query.andWhere('item.截止日期 <= :endDate', { endDate: filters.截止日期结束 });
    }
    if (filters.标题) {
      query.andWhere('item.标题 LIKE :title', { title: `%${filters.标题}%` });
    }

    const total = await query.clone().getCount();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 50;
    const data = await query
      .orderBy('item.创建时间', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return { data, total, page, pageSize };
  }

  async 查找One(id: string): Promise<事项> {
    const item = await this.事项Repo.findOne({ where: { id } });
    if (!item) {
      throw new NotFoundException(`事项 ${id} 不存在`);
    }
    return item;
  }

  async 更新(id: string, 更新Dto: 更新事项Dto): Promise<事项> {
    const item = await this.查找One(id);
    const oldStatus = item.状态;

    // 状态流转时设置时间戳
    if (更新Dto.状态 && 更新Dto.状态 !== oldStatus) {
      if (更新Dto.状态 === 事项状态.进行中 && !item.开始时间) {
        item.开始时间 = new Date();
      }
      if (更新Dto.状态 === 事项状态.已完成) {
        item.完成时间 = new Date();
      }
    }

    Object.assign(item, 更新Dto);
    return this.事项Repo.save(item);
  }

  async 提交验收(id: string): Promise<事项> {
    const item = await this.查找One(id);
    if (item.状态 !== 事项状态.进行中) {
      throw new Error('只有进行中的事项才能提交验收');
    }
    item.状态 = 事项状态.待验收;
    item.验收开始时间 = new Date();
    return this.事项Repo.save(item);
  }

  async 审核(
    id: string,
    通过: boolean,
    质量评分?: number,
    验收意见?: string,
    验收子项?: string,
  ): Promise<事项> {
    const item = await this.查找One(id);
    if (item.状态 !== 事项状态.待验收) {
      throw new Error('只有待验收的事项才能审核');
    }
    item.验收意见 = 验收意见 || item.验收意见;
    item.验收子项 = 验收子项 || item.验收子项;

    if (通过) {
      item.状态 = 事项状态.已完成;
      item.完成时间 = new Date();
      if (质量评分 !== undefined) {
        item.质量评分 = Math.max(0, Math.min(5, 质量评分));
      }
    } else {
      item.状态 = 事项状态.进行中;
      item.验收意见 = ''; // 驳回清空验收意见
      item.验收子项 = '';
    }
    return this.事项Repo.save(item);
  }

  async 删除(id: string): Promise<void> {
    const item = await this.查找One(id);
    await this.事项Repo.remove(item);
  }

  async 统计(部门?: string): Promise<{
    总数: number;
    已完成: number;
    进行中: number;
    超时数: number;
    完成率: number;
    超时率: number;
  }> {
    const qb = this.事项Repo.createQueryBuilder('item');
    if (部门) qb.andWhere('item.部门 = :dept', { dept: 部门 });

    const total = await qb.clone().getCount();
    const completed = await qb.clone().andWhere('item.状态 = :s', { s: 事项状态.已完成 }).getCount();
    const inProgress = await qb.clone().andWhere('item.状态 IN (:...ss)', {
      ss: [事项状态.进行中, 事项状态.待处理, 事项状态.待验收],
    }).getCount();
    const overdue = await qb.clone()
      .andWhere('item.截止日期 < :now', { now: new Date() })
      .andWhere('item.状态 NOT IN (:...ss)', { ss: [事项状态.已完成] })
      .getCount();

    return {
      总数: total,
      已完成: completed,
      进行中: inProgress,
      超时数: overdue,
      完成率: total > 0 ? Math.round((completed / total) * 100) : 0,
      超时率: total > 0 ? Math.round((overdue / total) * 100) : 0,
    };
  }
}

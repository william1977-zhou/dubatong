import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum 事项状态 {
  待分派 = '待分派',
  待处理 = '待处理',
  进行中 = '进行中',
  待验收 = '待验收',
  已完成 = '已完成',
}

export enum 紧急度 {
  紧急 = '紧急',
  重要 = '重要',
  一般 = '一般',
}

export enum 来源 {
  主动创建 = '主动创建',
  任务转化 = '任务转化',
  现场反馈 = '现场反馈',
}

/** 附件 */
export interface 附件 {
  name: string;
  url: string;
  size?: number;
}

/** 任务计划子项 */
export interface 任务子项 {
  id: string;
  内容: string;
  截止日期?: string;
  完成: boolean;
}

/** 验收子项（按权重评分） */
export interface 验收子项 {
  名称: string;
  权重: number; // 0-100
  评分: number; // 1-5
  备注?: string;
}

@Entity('事项')
export class 事项 {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 200 })
  标题: string;

  @Column({ type: 'text', nullable: true })
  描述: string;

  @Column({ type: 'varchar', length: 20, default: '一般' })
  紧急度: string;

  @Column({ type: 'varchar', length: 20, default: '待分派' })
  状态: string;

  @Column({ length: 50 })
  负责人: string;

  @Column({ type: 'simple-array', nullable: true })
  协作人: string[];

  @Column({ type: 'date', nullable: true })
  截止日期: Date;

  /** MVP：存为 JSON 字符串，前端解析 */
  @Column({ type: 'text', nullable: true })
  任务计划: string; // JSON: 任务子项[]

  @Column({ type: 'int', default: 0 })
  进度: number; // 0-100

  @Column({ length: 500, nullable: true })
  验收标准: string;

  @Column({ type: 'varchar', length: 20, default: '主动创建' })
  来源: string;

  @Column({ length: 50, nullable: true })
  部门: string;

  /** MVP：存为 JSON 字符串，前端解析 */
  @Column({ type: 'text', nullable: true })
  附件: string; // JSON: 附件[]

  @Column({ type: 'int', default: 0 })
  质量评分: number;

  @Column({ type: 'text', nullable: true })
  验收意见: string;

  /** MVP：存为 JSON 字符串，前端解析 */
  @Column({ type: 'text', nullable: true })
  验收子项: string; // JSON: 验收子项[]

  @Column({ type: 'datetime', nullable: true })
  开始时间: Date;

  @Column({ type: 'datetime', nullable: true })
  验收开始时间: Date;

  @Column({ type: 'datetime', nullable: true })
  完成时间: Date;

  @CreateDateColumn()
  创建时间: Date;

  @UpdateDateColumn()
  更新时间: Date;
}

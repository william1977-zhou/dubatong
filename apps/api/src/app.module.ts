import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { 事项Module } from './事项/事项.module';
import { 事项 } from './事项/事项.entity';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.DB_PATH || './data/dubatong.db',
      entities: [事项],
      synchronize: true,
      logging: process.env.NODE_ENV === 'development',
    }),
    事项Module,
    AuthModule,
  ],
})
export class AppModule {}

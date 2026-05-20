import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(private readonly jwtService: JwtService) {}

  // MVP：账号密码写死在环境变量里
  // 格式：user|pass|role,user2|pass2|role2
  async validateUser(username: string, password: string): Promise<any> {
    const usersRaw = process.env.USERS || 'admin|dubatong123|admin,test|test123|user';
    const users = usersRaw.split(',').reduce((acc: any, u: string) => {
      const parts = u.split('|');
      if (parts.length >= 2) {
        acc[parts[0]] = { password: parts[1], role: parts[2] || 'user' };
      }
      return acc;
    }, {});

    const user = users[username];
    if (user && user.password === password) {
      return { id: username, username, role: user.role };
    }
    return null;
  }

  async login(username: string, password: string) {
    const user = await this.validateUser(username, password);
    if (!user) {
      throw new UnauthorizedException('用户名或密码错误');
    }
    const payload = { sub: user.id, username: user.username, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user.id, username: user.username, role: user.role },
    };
  }
}

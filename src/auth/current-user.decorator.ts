import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { User } from '@prisma/client';

// A custom param decorator is DI's answer to "stop repeating
// `req.user` in every controller method." Usage: findAll(@CurrentUser() user: User).
// It reads whatever ClerkAuthGuard attached to the request in the guard
// above — decorator and guard are a pair, one produces what the other consumes.
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): User => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);

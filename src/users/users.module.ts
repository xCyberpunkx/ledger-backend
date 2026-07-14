import { Global, Module } from '@nestjs/common';
import { UsersService } from './users.service';

// @Global() — the precise reason ClerkAuthGuard broke in OrganizationsModule:
// AuthModule was global, but AuthModule importing UsersModule internally
// does NOT make UsersModule's exports global too — @Global() only affects
// the exports of the module it's applied to directly. ClerkAuthGuard's
// constructor depends on UsersService; when Nest builds a fresh
// ClerkAuthGuard instance for a module that merely uses it via
// @UseGuards() (rather than reusing an existing singleton), that fresh
// instance still needs UsersService resolvable from wherever it's being
// built. Making UsersModule global directly closes this for every future
// module — V2 through V7 — without each one needing to remember
// `imports: [UsersModule]`.
@Global()
@Module({
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}

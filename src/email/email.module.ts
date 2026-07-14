import { Global, Module } from '@nestjs/common';
import { EmailService } from './email.service';

// @Global() is safe here in a way it wasn't for guard classes: EmailService
// is only ever consumed via normal constructor injection (e.g.
// `constructor(private email: EmailService)`), which reliably respects
// @Global() exports. The DI gotcha from ORG-01/03 was specific to
// @UseGuards(SomeClass) resolving guards through a different mechanism —
// it doesn't apply to plain injected services like this one.
@Global()
@Module({
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}

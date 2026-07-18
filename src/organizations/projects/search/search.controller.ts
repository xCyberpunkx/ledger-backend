import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Membership } from '@prisma/client';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { CurrentMembership } from '../../decorators/current-membership.decorator';
import { SearchService } from './search.service';
import { SearchQueryDto } from './dto/search-query.dto';

// Org-level, like DashboardController — search spans projects, so it
// doesn't belong nested under a single project's route.
@Controller('organizations/:organizationId/search')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  search(
    @Param('organizationId') organizationId: string,
    @CurrentMembership() membership: Membership,
    @Query() query: SearchQueryDto,
  ) {
    return this.searchService.search(
      organizationId,
      membership.id,
      membership.role,
      query.q,
      query.limit,
    );
  }
}

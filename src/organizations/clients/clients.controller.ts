import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { Roles } from '../decorators/roles.decorator';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

// OWNER/ADMIN only, org-wide — see the scope note in chat: MEMBER
// visibility depends on ProjectAssignment, which doesn't exist yet.
@Controller('organizations/:organizationId/clients')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
@Roles(OrgRole.OWNER, OrgRole.ADMIN)
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateClientDto,
  ) {
    return this.clientsService.create(organizationId, dto);
  }

  @Get()
  findAll(@Param('organizationId') organizationId: string) {
    return this.clientsService.findAll(organizationId);
  }

  @Get(':clientId')
  findOne(
    @Param('organizationId') organizationId: string,
    @Param('clientId') clientId: string,
  ) {
    return this.clientsService.findOne(organizationId, clientId);
  }

  @Patch(':clientId')
  update(
    @Param('organizationId') organizationId: string,
    @Param('clientId') clientId: string,
    @Body() dto: UpdateClientDto,
  ) {
    return this.clientsService.update(organizationId, clientId, dto);
  }

  @Delete(':clientId')
  remove(
    @Param('organizationId') organizationId: string,
    @Param('clientId') clientId: string,
  ) {
    return this.clientsService.remove(organizationId, clientId);
  }
}

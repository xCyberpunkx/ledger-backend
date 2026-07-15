import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  create(organizationId: string, dto: CreateClientDto) {
    return this.prisma.client.create({
      data: {
        organizationId,
        name: dto.name,
        company: dto.company,
        email: dto.email,
      },
    });
  }

  findAll(organizationId: string) {
    return this.prisma.client.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(organizationId: string, clientId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, organizationId },
    });
    // findFirst scoped to BOTH id and organizationId in one query — not
    // findUnique({id}) followed by a manual org check. A client that
    // exists but belongs to a different org should look identical to a
    // client that doesn't exist at all: same 404, same message, nothing
    // that lets someone learn a client ID is real by watching the
    // response shape change.
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async update(organizationId: string, clientId: string, dto: UpdateClientDto) {
    await this.findOne(organizationId, clientId); // 404s if cross-org
    return this.prisma.client.update({
      where: { id: clientId },
      data: dto,
    });
  }

  async remove(organizationId: string, clientId: string) {
    await this.findOne(organizationId, clientId); // 404s if cross-org
    await this.prisma.client.delete({ where: { id: clientId } });
    return { deleted: true };
  }
}

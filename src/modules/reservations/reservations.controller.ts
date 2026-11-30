
import {
    Body,
    Controller,
    Param,
    ParseUUIDPipe,
    Post,
    Get
} from '@nestjs/common';

import { ReservationsService } from './reservations.service.js';
import { CreateReservationDto } from './dto/create-reservation.dto.js';

@Controller('reservations')
export class ReservationsController {
    constructor(
        private readonly reservationsService: ReservationsService,
    ) { }

    @Post()
    create(@Body() dto: CreateReservationDto) {
        return this.reservationsService.create(dto);
    }

    @Post(':id/confirm')
    confirm(
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        return this.reservationsService.confirm(id);
    }

    @Post(':id/cancel')
    cancel(
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        return this.reservationsService.cancel(id);
    }

    @Get(':id')
    findOne(
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        return this.reservationsService.findOne(id)
    }
}

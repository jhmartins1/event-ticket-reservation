
import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';

import { ReservationEntity } from './entities/reservation.entity.js';
import { SeatEntity } from '../seats/entities/seat.entity.js';

import { ReservationsController } from './reservations.controller.js';
import { ReservationsService } from './reservations.service.js';

@Module({
    imports: [
        MikroOrmModule.forFeature([
            ReservationEntity,
            SeatEntity,
        ]),
    ],
    controllers: [ReservationsController],
    providers: [ReservationsService],
})
export class ReservationsModule { }

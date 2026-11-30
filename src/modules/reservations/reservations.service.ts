
import {
    Injectable,
    NotFoundException,
    ConflictException,
} from '@nestjs/common';

import { LockMode } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';

import { ReservationEntity } from './entities/reservation.entity.js';
import { ReservationStatus } from './enums/reservation-status.enum.js';
import { SeatEntity } from '../seats/entities/seat.entity.js';
import { CreateReservationDto } from './dto/create-reservation.dto.js';
import { Cron } from '@nestjs/schedule'

@Injectable()
export class ReservationsService {
    constructor(
        @InjectRepository(ReservationEntity)
        private readonly reservationRepository: EntityRepository<ReservationEntity>,

        @InjectRepository(SeatEntity)
        private readonly seatRepository: EntityRepository<SeatEntity>,
    ) { }

    async create(dto: CreateReservationDto): Promise<ReservationEntity> {
        const em = this.reservationRepository.getEntityManager();

        return em.transactional(async (tx) => {
            const seat = await tx.findOne(
                SeatEntity,
                { id: dto.seatId },
                { lockMode: LockMode.PESSIMISTIC_WRITE },
            );

            if (!seat) {
                throw new NotFoundException('Seat not found');
            }

            const now = new Date();

            const existingReservation = await tx.findOne(
                ReservationEntity,
                {
                    seat: seat.id,
                    $or: [
                        { status: ReservationStatus.CONFIRMED },
                        {
                            status: ReservationStatus.PENDING,
                            expiresAt: { $gt: now },
                        },
                    ],
                },
            );

            if (existingReservation) {
                throw new ConflictException('Seat is already reserved');
            }

            const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);

            const reservation = tx.create(ReservationEntity, {
                userId: dto.userId,
                seat,
                status: ReservationStatus.PENDING,
                expiresAt,
                createdAt: now,
            });

            tx.persist(reservation);
            await tx.flush();

            return reservation;
        });
    }


    async confirm(reservationId: string): Promise<ReservationEntity> {
        const em = this.reservationRepository.getEntityManager();

        return em.transactional(async (tx) => {
            const reservation = await tx.findOne(
                ReservationEntity,
                { id: reservationId },
                { lockMode: LockMode.PESSIMISTIC_WRITE },
            );

            if (!reservation) {
                throw new NotFoundException('Reservation not found');
            }

            if (reservation.status !== ReservationStatus.PENDING) {
                throw new ConflictException(
                    'Reservation cannot be confirmed',
                );
            }

            if (reservation.expiresAt <= new Date()) {
                reservation.status = ReservationStatus.EXPIRED;
                await tx.flush();

                return reservation;
            }

            reservation.status = ReservationStatus.CONFIRMED;
            await tx.flush();

            return reservation;
        });
    }

    async cancel(reservationId: string): Promise<ReservationEntity> {
        const em = this.reservationRepository.getEntityManager();

        return em.transactional(async (tx) => {
            const reservation = await tx.findOne(
                ReservationEntity,
                { id: reservationId },
                { lockMode: LockMode.PESSIMISTIC_WRITE },
            )

            if (!reservation) {
                throw new NotFoundException('Reservation not found');
            }

            if (
                reservation.status === ReservationStatus.CANCELLED ||
                reservation.status === ReservationStatus.EXPIRED
            ) {
                throw new ConflictException('Reservation cannot be cancelled');
            }


            if (
                reservation.status === ReservationStatus.PENDING &&
                reservation.expiresAt <= new Date()
            ) {
                reservation.status = ReservationStatus.EXPIRED;
                await tx.flush();

                return reservation;
            }


            reservation.status = ReservationStatus.CANCELLED

            await tx.flush()

            return reservation;
        })
    }

    async findOne(reservationId: string): Promise<ReservationEntity> {
        const reservation = await this.reservationRepository.findOne(
            { id: reservationId }
        );

        if (!reservation) {
            throw new NotFoundException('Reservation not found');
        }

        return reservation;
    }

    @Cron('* * * * *')
    async expireReservations(): Promise<void> {
        const now = new Date();

        const expiredCount = await this.reservationRepository.nativeUpdate(
            {
                status: ReservationStatus.PENDING,
                expiresAt: { $lt: now }
            },
            {
                status: ReservationStatus.EXPIRED,
            },
        );

        if (expiredCount > 0) {
            console.log(`${expiredCount} reservation(s) expired.`)
        }
    }

}

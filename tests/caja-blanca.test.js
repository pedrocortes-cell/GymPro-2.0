import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validity } from '../domain.js';

const membresia = {
    status: 'vigente',
    start_date: '2026-12-01',
    end_date: '2026-12-30'
};

test('CB-01: Membresía vigente', () => {
    assert.equal(
        validity(membresia, '2026-12-18'), true
    );
});

test('CB-02: Membresía cancelada', () => {
    assert.equal(
        validity({
            ...membresia,
            status: 'cancelada'
        }, '2026-12-18'), false
    );
});

test('CB-03: Fecha anterior al inicio', () => {
    assert.equal(
        validity(membresia, '2026-11-30'), false
    );
});

test('CB-04: Membresía vencida', () => {
    assert.equal(
        validity(membresia, '2026-12-31'), false
    );
});

test('CB-05: Fechas límite de vigencia', () => {
    assert.equal(
        validity(membresia, '2026-12-01'), true
    );

    assert.equal(
        validity(membresia, '2026-12-30'), true
    );
});

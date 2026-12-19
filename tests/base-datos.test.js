import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../database/db.js';
import { randomUUID } from 'node:crypto';

test('BD-06: Restricciones de integridad', async () => {
    const db = await openDatabase({
        DB_ENGINE: 'sqlite',
        DB_PATH: ':memory:'
    });

    try {
        await db.withLock(async d => {
            const id = randomUUID();

            const sql = `INSERT INTO gp_users
                (id, username, name, hash, role, active, created)
                VALUES (?, ?, ?, ?, ?, ?, ?)`;

            await d.run(sql, [
                id, 'qa_test', 'Usuario QA',
                'hash-ficticio', 'admin', 1,
                new Date().toISOString()
            ]);

            // Comprobar restricción UNIQUE.
            await assert.rejects(
                () => d.run(sql, [
                    randomUUID(), 'qa_test',
                    'Duplicado QA', 'hash-ficticio',
                    'admin', 1, new Date().toISOString()
                ]),
                /UNIQUE constraint failed/i
            );

            // Comprobar integridad referencial.
            await assert.rejects(
                () => d.run(
                    `INSERT INTO gp_visits
                    (id, member_id, date, arrived, departed, user_id)
                    VALUES (?, ?, ?, ?, ?, ?)`,
                    [
                        randomUUID(), randomUUID(),
                        '2026-12-18',
                        new Date().toISOString(),
                        null, id
                    ]
                ),
                /FOREIGN KEY constraint failed/i
            );

            const resultado = await d.one(
                'SELECT COUNT(*) AS total FROM gp_users'
            );

            assert.equal(resultado.total, 1);

            console.log('Duplicados rechazados correctamente.');
            console.log('Claves foraneas verificadas.');
        });
    } finally {
        await db.close();
    }
});

test('BD-07: Reversion de transaccion', async () => {
    const db = await openDatabase({
        DB_ENGINE: 'sqlite',
        DB_PATH: ':memory:'
    });

    try {
        const anterior = await db.withLock(
            d => d.one(
                'SELECT name FROM gp_settings WHERE id = 1'
            )
        );

        await assert.rejects(
            () => db.withLock(async d => {
                await d.run(
                    'UPDATE gp_settings SET name = ? WHERE id = 1',
                    ['Cambio temporal QA']
                );

                throw new Error('Error simulado QA');
            }, true),
            /Error simulado QA/
        );

        const posterior = await db.withLock(
            d => d.one(
                'SELECT name FROM gp_settings WHERE id = 1'
            )
        );

        assert.equal(posterior.name, anterior.name);

        console.log('Valor original:', anterior.name);
        console.log('Valor recuperado:', posterior.name);
        console.log('ROLLBACK ejecutado correctamente.');
    } finally {
        await db.close();
    }
});

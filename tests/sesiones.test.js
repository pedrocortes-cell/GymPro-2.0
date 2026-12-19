
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';

test('PS-04: Expiracion de sesion', async () => {

    const app = await createApp({
        DB_ENGINE: 'sqlite',
        DB_PATH: ':memory:',
        HOST: '127.0.0.1'
    });

    await new Promise(resolve =>
        app.server.listen(0, '127.0.0.1', resolve)
    );

    const base = 'http://127.0.0.1:' +
        app.server.address().port;

    try {

        const setup = await fetch(base + '/api/setup', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-GymPro-Request': '1'
            },
            body: JSON.stringify({
                gym: 'GymPro QA',
                name: 'Administrador QA',
                username: 'admin_qa',
                password: 'SesionPrueba!2026'
            })
        });

        assert.equal(setup.status, 201);

        const cookie = setup.headers.get('set-cookie');

        assert.match(cookie, /HttpOnly/);
        assert.match(cookie, /SameSite=Strict/);
        assert.match(cookie, /Max-Age=28800/);

        const headers = {
            Cookie: cookie.split(';')[0]
        };

        const antes = await fetch(
            base + '/api/state', { headers }
        );

        assert.equal(antes.status, 200);

        console.log('Sesion vigente: acceso autorizado.');
        console.log('Codigo HTTP:', antes.status);

        // Simular vencimiento en la base temporal.
        await app.db.withLock(async d => {
            await d.run(
                'UPDATE gp_sessions SET expires = ?',
                ['2000-01-01T00:00:00.000Z']
            );
        }, true);

        const despues = await fetch(
            base + '/api/state', { headers }
        );

        assert.equal(despues.status, 401);

        const respuesta = await despues.json();

        assert.equal(respuesta.error, 'Inicia sesión.');

        console.log('Sesion expirada: acceso rechazado.');
        console.log('Codigo HTTP:', despues.status);
        console.log('Mensaje:', respuesta.error);

    } finally {
        await app.close();
    }
});

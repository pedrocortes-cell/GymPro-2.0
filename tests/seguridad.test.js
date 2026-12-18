
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.js';
import { memberValues } from '../domain.js';

test('Validación de socios en el servidor', () => {
    const valid = {
        first_name: 'Socio',
        last_name: 'Prueba',
        email: 'socio@example.invalid',
        phone: '5551234567'
    };

    assert.equal(memberValues(valid)[3], valid.email);

    assert.throws(
        () => memberValues({ ...valid, first_name: '' }),
        { status: 400 }
    );

    assert.throws(
        () => memberValues({ ...valid, email: '123prueba' }),
        { status: 400 }
    );

    assert.throws(
        () => memberValues({ ...valid, phone: 'abc' }),
        { status: 400 }
    );
});

test('Validación estricta del tipo de contenido HTTP', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gympro-security-'));

    let app;

    try {
        app = await createApp({
            DB_ENGINE: 'sqlite',
            DB_PATH: join(dir, 'test.sqlite'),
            HOST: '127.0.0.1'
        });

        await new Promise((resolve, reject) => {
            app.server.once('error', reject);
            app.server.listen(0, '127.0.0.1', resolve);
        });

        const url = `http://127.0.0.1:${app.server.address().port}/api/setup`;

        async function statusFor(contentType) {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': contentType,
                    'X-GymPro-Request': '1'
                },
                body: '{}'
            });

            await response.text();

            return response.status;
        }

        assert.equal(
            await statusFor('application/json; charset=utf-8'),
            400,
            'JSON válido, campos obligatorios ausentes'
        );

        assert.equal(
            await statusFor('text/plain'),
            415,
            'Tipo de contenido no admitido'
        );

        assert.equal(
            await statusFor('application/json-invalid'),
            415,
            'Un tipo incorrecto debe rechazarse con HTTP 415'
        );

    } finally {
        if (app) await app.close();

        rmSync(dir, {
            recursive: true,
            force: true
        });
    }
});

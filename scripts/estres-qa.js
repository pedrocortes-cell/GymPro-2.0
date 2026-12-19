
import { performance } from 'node:perf_hooks';

const url = 'http://127.0.0.1:3001/api/status';

async function solicitud() {
    const inicio = performance.now();

    try {
        const respuesta = await fetch(url, {
            signal: AbortSignal.timeout(5000)
        });

        await respuesta.text();

        return {
            tiempo: performance.now() - inicio,
            correcta: respuesta.status === 200
        };

    } catch {
        return {
            tiempo: performance.now() - inicio,
            correcta: false
        };
    }
}

async function prueba(concurrencia) {
    const inicio = performance.now();
    const resultados = [];

    for (let ronda = 0; ronda < 3; ronda++) {
        const lote = await Promise.all(
            Array.from(
                { length: concurrencia },
                () => solicitud()
            )
        );

        resultados.push(...lote);
    }

    const duracion = performance.now() - inicio;
    const tiempos = resultados
        .map(r => r.tiempo)
        .sort((a, b) => a - b);

    const exitosas = resultados.filter(
        r => r.correcta
    ).length;

    const promedio = tiempos.reduce(
        (a, b) => a + b, 0
    ) / tiempos.length;

    return {
        Concurrencia: concurrencia,
        Solicitudes: resultados.length,
        Exitosas: exitosas,
        Errores: resultados.length - exitosas,
        'Minimo ms': tiempos[0].toFixed(2),
        'Promedio ms': promedio.toFixed(2),
        'Maximo ms': tiempos.at(-1).toFixed(2),
        'P95 ms': tiempos[
            Math.ceil(tiempos.length * 0.95) - 1
        ].toFixed(2),
        'Solicitudes/s': (
            resultados.length / (duracion / 1000)
        ).toFixed(2)
    };
}

console.log('PR-04: Estres controlado GymPro');
console.log('Entorno local de demostracion');

const resultados = [];
for (const cantidad of [30, 40, 50]) {
    resultados.push(await prueba(cantidad));
}

console.table(resultados);

console.log('Prueba finalizada.');

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Carga las funciones reales de permiso por rol desde script.js (cliente).
function loadClientRoleFunctions() {
    const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
    const names = ['normalizeUserRole', 'isSuperUser', 'isSecretaryUser', 'isOperatorUser', 'isGuestUser', 'canUseHistorialIndicadores'];
    const code = names.map((name) => {
        const match = source.match(new RegExp('^function ' + name + '\\([^]*?^}', 'm'));
        assert.ok(match, `Función real ${name}`);
        return match[0];
    }).join('\n');
    const context = {};
    vm.runInNewContext(code, context);
    return context;
}

test('botones de indicador: solo OPERADOR, SECRETARIA y SUPER', () => {
    const c = loadClientRoleFunctions();
    const roles = ['OPERADOR', 'SECRETARIA', 'SUPER', 'SUPERVISOR', 'ADMIN', 'CONTADOR'];
    assert.deepEqual(roles.map((role) => c.canUseHistorialIndicadores({ role, username: 'x' })), [true, true, true, false, false, false]);
    assert.equal(c.canUseHistorialIndicadores({ role: 'OPERADOR', isGuest: true }), false);
    assert.equal(c.canUseHistorialIndicadores(null), false);
});

test('la ficha trae los siete botones con la clave del contrato y su title', () => {
    const html = fs.readFileSync(path.join(__dirname, '../registro/login/registro.html'), 'utf8');
    const esperados = {
        retira_subsanar: 'RETIRA PARA SUBSANAR',
        reingreso_subsanado: 'REINGRESO SUBSANADO',
        sale_sag: 'SALE AL SAG',
        regresa_sag: 'REGRESA DEL SAG',
        notificacion_hallazgos: 'NOTIFICACIÓN DE HALLAZGOS',
        retira_finalizada_spr: 'RETIRAR CARPETA FINALIZADA SPR',
        planos_subsanados: 'PLANOS SUBSANADOS'
    };
    const encontrados = {};
    const re = /<button[^>]*class="indicador-btn"[^>]*data-indicador="([a-z_]+)"[^>]*title="([^"]+)"[^>]*>([^<]+)<\/button>/g;
    let match;
    while ((match = re.exec(html)) !== null) {
        encontrados[match[1]] = match[3].trim();
    }
    assert.deepEqual(encontrados, esperados);
});

test('editar el historial sin cambiar el texto conserva el comentario guardado (SPR en mayuscula)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
    const code = ['formatComentarioTitleCase', 'resolveHistoryEditComentario'].map((name) => {
        const match = source.match(new RegExp('^function ' + name + '\\([^]*?^}', 'm'));
        assert.ok(match, `Función real ${name}`);
        return match[0];
    }).join('\n');
    const c = {};
    vm.runInNewContext(code, c);
    const guardado = 'Retirar Carpeta Finalizada SPR';
    // Solo se corrige la fecha: el modal muestra el texto formateado y se reenvia el guardado.
    assert.equal(c.resolveHistoryEditComentario(c.formatComentarioTitleCase(guardado), guardado), guardado);
    // Si el texto cambia, se guarda lo escrito con el formato de siempre.
    assert.equal(c.resolveHistoryEditComentario('retirar carpeta otra', guardado), c.formatComentarioTitleCase('retirar carpeta otra'));
    assert.equal(c.resolveHistoryEditComentario('', guardado), '');
});

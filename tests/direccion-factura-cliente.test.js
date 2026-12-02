const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Carga desde script.js (cliente) la decision real de copiar el DOMICILIO a la DIRECCION de factura.
function loadClientFunctions() {
    const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
    const names = ['normalizeInvoiceText', 'decidirCopiaDireccionFactura'];
    const code = names.map((name) => {
        const match = source.match(new RegExp('^function ' + name + '\\([^]*?^}', 'm'));
        assert.ok(match, `Función real ${name}`);
        return match[0];
    }).join('\n');
    const context = {};
    vm.runInNewContext(code, context);
    return context;
}

test('direccion de factura vacia: se copia el domicilio normalizado', () => {
    const c = loadClientFunctions();
    assert.equal(c.decidirCopiaDireccionFactura('Calle  Uno 123 ', '', ''), 'Calle Uno 123');
    assert.equal(c.decidirCopiaDireccionFactura('Calle', '   ', ''), 'Calle');
});

test('direccion igual a la copia anterior: sigue sincronizada mientras se escribe', () => {
    const c = loadClientFunctions();
    assert.equal(c.decidirCopiaDireccionFactura('Calle Uno 12', 'Calle Uno 1', 'Calle Uno 1'), 'Calle Uno 12');
    // Si se borra el domicilio, la copia tambien se vacia.
    assert.equal(c.decidirCopiaDireccionFactura('', 'Calle Uno 1', 'Calle Uno 1'), '');
});

test('direccion escrita a mano: no se toca', () => {
    const c = loadClientFunctions();
    assert.equal(c.decidirCopiaDireccionFactura('Calle Uno', 'Otra direccion 5', ''), null);
    assert.equal(c.decidirCopiaDireccionFactura('Calle Uno 12', 'Calle Uno 1 depto 4', 'Calle Uno 1'), null);
});

test('respeta el limite de 255 caracteres de la direccion de factura', () => {
    const c = loadClientFunctions();
    const largo = 'A'.repeat(300);
    assert.equal(c.decidirCopiaDireccionFactura(largo, '', '').length, 255);
});

test('el formulario reinicia la copia y solo copia al crear un ingreso', () => {
    const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
    const reset = source.match(/^function resetFacturaForm\(\)[^]*?^}/m);
    assert.ok(reset, 'Función real resetFacturaForm');
    assert.match(reset[0], /facturaDireccionCopiada = '';/);
    const copia = source.match(/^function copyDomicilioToFacturaDireccion\(\)[^]*?^}/m);
    assert.ok(copia, 'Función real copyDomicilioToFacturaDireccion');
    assert.match(copia[0], /loadedIngresoOriginal/);
});

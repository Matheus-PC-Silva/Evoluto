// Executa as suítes no navegador. Fica num arquivo separado (e não inline no HTML) para respeitar
// a Content-Security-Policy do backend quando a página é aberta em http://localhost:3000/tests/.
mocha.setup({ ui: 'bdd', timeout: 10000 });
await import('./fumaca.test.js');
await import('./estado.test.js');
await import('./api.test.js');
await import('./ui.test.js');
mocha.run();

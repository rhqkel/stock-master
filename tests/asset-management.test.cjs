const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
function load(name) {
  const context = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, `../lib/${name}.ts`), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, context);
  return context.exports;
}
const { editAsset, revalueAsset, moveAssetToIndex, selectAssets } = load('asset-calculations');
const { emptyPortfolio, validPortfolio } = load('portfolio-storage');
const asset = { id: 'a', name: 'TQQQ', category: '미국주식', quantity: 2, avgPriceUsd: 50,
  avgPriceKrw: 60000, currentPriceUsd: 60, currentPriceKrw: 78000, return1D: 8, return1Y: 12 };

test('manual prices anchor to the edited currency and preserve acquisition costs during FX refresh', () => {
  const manual = editAsset(asset, 'category', '무한매수', 1300);
  assert.equal(manual.return1D, undefined);
  const dollars = editAsset(manual, 'currentPriceUsd', 70, 1400);
  assert.equal(dollars.manualPriceCurrency, 'USD');
  assert.equal(dollars.currentPriceKrw, 98000);
  const refreshed = revalueAsset(dollars, 1500);
  assert.equal(refreshed.currentPriceUsd, 70);
  assert.equal(refreshed.currentPriceKrw, 105000);
  assert.equal(refreshed.avgPriceKrw, 60000);
  assert.equal(refreshed.avgPriceUsd, 50);
  const won = editAsset(dollars, 'currentPriceKrw', 150000, 1500);
  assert.equal(won.manualPriceCurrency, 'KRW');
  assert.equal(won.currentPriceUsd, 100);
  assert.equal(revalueAsset(won, 1250).currentPriceKrw, 150000);
  assert.equal(revalueAsset(won, 1250).currentPriceUsd, 120);
});

test('manual holdings survive backups and account state validation', () => {
  const manual = editAsset(editAsset(asset, 'category', '무한매수', 1400), 'currentPriceKrw', 140000, 1400);
  const state = JSON.parse(JSON.stringify({ ...emptyPortfolio, assets: [manual] }));
  assert.equal(validPortfolio(state), true);
  assert.equal(state.assets[0].manualPriceCurrency, 'KRW');
  assert.equal(validPortfolio({ ...state, assets: [{ ...manual, manualPriceCurrency: 'EUR' }] }), false);
  assert.equal(validPortfolio({ ...emptyPortfolio, assets: [asset] }), true);
});

test('reordering is non-mutating, works in both directions, and preserves every holding', () => {
  const assets = [asset, { ...asset, id: 'b', name: 'MSFT' }, { ...asset, id: 'c', name: 'BTC' }];
  const reordered = moveAssetToIndex(assets, 'a', 2);
  assert.equal(reordered.map(a => a.id).join(','), 'b,c,a');
  assert.equal(assets.map(a => a.id).join(','), 'a,b,c');
  assert.equal(moveAssetToIndex(reordered, 'a', 0).map(a => a.id).join(','), 'a,b,c');
  assert.equal(moveAssetToIndex(assets, 'unknown', 0), assets);
  assert.equal(moveAssetToIndex(assets, 'a', NaN), assets);
  assert.equal(moveAssetToIndex(assets, 'a', 0), assets);
  const persisted = JSON.parse(JSON.stringify(reordered));
  assert.equal(selectAssets(persisted, '', '전체', 'registered', 'KRW').map(a => a.id).join(','), 'b,c,a');
  assert.equal(selectAssets(reordered, 'TQQQ', '전체', 'registered', 'KRW')[0].id, 'a');
  const manual = { ...asset, category: '무한매수' };
  assert.equal(selectAssets([manual, assets[1]], '', '무한매수', 'registered', 'KRW').length, 1);
});

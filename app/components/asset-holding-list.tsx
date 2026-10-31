"use client";

import type { Asset } from '@/lib/portfolio-types';
import { ASSET_CATEGORIES, assetReturn } from '@/lib/asset-calculations';
import { PrivateNumberInput, useAmountPrivacy } from './amount-privacy';

type Props = {
  assets: Asset[];
  allAssets: Asset[];
  currency: 'KRW' | 'USD';
  onUpdate: (id: string, field: keyof Asset, value: string | number) => void;
  onRefresh: (asset: Asset) => void;
  onRemove: (id: string) => void;
  onReorder: (id: string, index: number) => void;
  orderingEnabled: boolean;
  refreshing: boolean;
};

const number = (value: number) => value.toLocaleString('ko-KR', { maximumFractionDigits: 2 });

export default function AssetHoldingList({ assets, allAssets, currency, onUpdate, onRefresh, onRemove, onReorder, orderingEnabled, refreshing }: Props) {
  const hidden = useAmountPrivacy();
  if (!assets.length) return <div className="mobile-assets-empty">아직 등록한 자산이 없어요.<br />‘자산 추가’로 첫 자산을 등록하세요.</div>;
  return <div className="holding-list">
    {assets.map(asset => {
      const cash = asset.category === '현금';
      const manual = asset.category === '무한매수';
      const index = allAssets.findIndex(item => item.id === asset.id);
      const price = currency === 'USD' ? asset.currentPriceUsd : asset.currentPriceKrw;
      const average = currency === 'USD' ? asset.avgPriceUsd : asset.avgPriceKrw;
      const rate = assetReturn(asset, currency);
      const profit = (price - average) * asset.quantity;
      const money = (v: number, unit = currency) => hidden ? '••••' : `${unit === 'USD' ? '$' : '₩'}${number(v)}`;
      const input = (field: keyof Asset, label: string) => <label key={field}>{label}<PrivateNumberInput
        aria-label={`${asset.name} ${label}`} inputMode="decimal" step="any" min="0" value={Number(asset[field]) || 0}
        onChange={event => onUpdate(asset.id, field, event.target.value)} /></label>;
      return <article className="holding-card" key={asset.id} aria-label={`${asset.name} 자산`}>
        <div className="holding-card-top">
          <div className="holding-identity"><span className="holding-rank">{String(index + 1).padStart(2, '0')}</span><div>
            <span className={`holding-category${manual ? ' is-manual' : ''}`}>{asset.category}</span>
            <h4>{asset.name || '이름 없는 자산'}</h4>
          </div></div>
          <span className="holding-source">{cash ? `${asset.cashCurrency === 'USD' ? '달러' : '원화'} 현금` : manual ? '직접 입력' : '자동 시세'}</span>
        </div>
        <div className="holding-metrics">
          <div><span>평가금액</span><strong>{money(price * asset.quantity)}</strong></div>
          <div><span>{cash ? '보유 통화' : '보유 수량'}</span><strong>{cash ? (asset.cashCurrency || 'KRW') : hidden ? '••••' : number(asset.quantity)}</strong></div>
          <div><span>평단 대비 수익률</span><strong className={rate >= 0 ? 'holding-positive' : 'holding-negative'}>{cash ? '—' : `${rate >= 0 ? '+' : ''}${rate.toFixed(2)}%`}</strong></div>
        </div>
        {!cash && <p className="holding-price-line">현재가 <b>{money(price)}</b><span>평단가 {money(average)}</span><span className={profit >= 0 ? 'holding-positive' : 'holding-negative'}>평가손익 {profit >= 0 ? '+' : ''}{money(profit)}</span></p>}
        <details className="holding-editor">
          <summary>상세 정보 · 수정 <span aria-hidden="true">＋</span></summary>
          <div className="holding-fields">
            <label>자산 분류<select aria-label={`${asset.name} 자산 분류`} value={asset.category} onChange={e => onUpdate(asset.id, 'category', e.target.value)}>
              {ASSET_CATEGORIES.map(category => <option key={category}>{category}</option>)}
            </select></label>
            <label>종목명 / 현금 명칭<input aria-label={`${asset.name} 종목명`} value={asset.name} onChange={e => onUpdate(asset.id, 'name', e.target.value)} /></label>
            {cash ? <>
              <label>현금 기준 통화<select aria-label={`${asset.name} 현금 기준 통화`} value={asset.cashCurrency || 'KRW'} onChange={e => onUpdate(asset.id, 'cashCurrency', e.target.value)}><option value="KRW">원화 보유액 유지</option><option value="USD">달러 보유액 유지</option></select></label>
              {input('currentPriceKrw', '현금 보유액 (원)')}{input('currentPriceUsd', '현금 보유액 (달러)')}
            </> : <>
              {input('quantity', '보유 수량')}{input('avgPriceKrw', '매수 평단가 (원)')}{input('avgPriceUsd', '매수 평단가 (달러)')}
              {manual ? <>
                <label>현재가 기준 통화<select aria-label={`${asset.name} 현재가 기준 통화`} value={asset.manualPriceCurrency || 'USD'} onChange={e => onUpdate(asset.id, 'manualPriceCurrency', e.target.value)}><option value="USD">달러 현재가 유지</option><option value="KRW">원화 현재가 유지</option></select></label>
                {input('currentPriceUsd', '현재가 직접 입력 (달러)')}{input('currentPriceKrw', '현재가 직접 입력 (원)')}
              </> : <div className="holding-readonly"><span>현재가 (자동 시세)</span><b>{money(asset.currentPriceUsd, 'USD')} / {money(asset.currentPriceKrw, 'KRW')}</b></div>}
              <div className="holding-readonly"><span>통화별 수익률</span><b>USD {assetReturn(asset, 'USD').toFixed(2)}% · KRW {assetReturn(asset, 'KRW').toFixed(2)}%</b></div>
            </>}
          </div>
          <p className="holding-hint">{cash ? '보유액을 입력한 통화를 기준으로 다른 통화가 환산됩니다.' : manual ? '원·달러 중 한쪽 현재가를 입력하면 다른 통화는 환산됩니다. 기준 통화의 현재가는 환율 갱신 후에도 유지됩니다. 기간별 등락은 직접 입력 시 제공되지 않습니다.' : '평단가는 매수 당시 금액입니다. 시세·환율 갱신으로 바뀌지 않습니다.'}</p>
          <p className="holding-hint">수정한 내용은 자동 저장됩니다.</p>
        </details>
        <div className="holding-card-bottom">
          <div className="holding-order-controls">
            <button type="button" disabled={!orderingEnabled || index === 0} aria-label={`${asset.name} 위로 이동`} onClick={() => onReorder(asset.id, index - 1)}>↑</button>
            <button type="button" disabled={!orderingEnabled || index === allAssets.length - 1} aria-label={`${asset.name} 아래로 이동`} onClick={() => onReorder(asset.id, index + 1)}>↓</button>
            <select aria-label={`${asset.name} 표시 순서`} disabled={!orderingEnabled} value={index} onChange={event => onReorder(asset.id, Number(event.target.value))}>
              {allAssets.map((item, position) => <option key={item.id} value={position}>{position + 1}번 · {item.name || '이름 없는 자산'}</option>)}
            </select>
          </div>
          <div className="holding-actions">
            {!cash && !manual && <button type="button" disabled={refreshing} onClick={() => onRefresh(asset)}>↻ 갱신</button>}
            <button type="button" className="holding-delete" onClick={() => {
              if (window.confirm(`${asset.name || '이 자산'}을 삭제할까요? 삭제 후에는 변경 이력에서 되돌릴 수 있습니다.`)) onRemove(asset.id);
            }}>삭제</button>
          </div>
        </div>
      </article>;
    })}
  </div>;
}

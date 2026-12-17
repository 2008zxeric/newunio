import React from 'react';
import { PicksAdmin } from '../../components/PicksAdmin';
import { ALL_PRODUCTS } from '../../data/catalogData';
import { useToast } from '../components/Toast';

/** 本月严选管理页（路由版）：此前 PicksAdmin 只挂在已下线的 AdminConsole 里，后台无入口。 */
export default function PicksPage() {
  const { success } = useToast();
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-serif text-xl font-bold text-[#1A2E1A]">✨ 本月严选</h2>
        <p className="text-xs text-slate-500 mt-1">每月约 15 日更新 10 款；保存后首页前 5 与严选频道同步生效（管理员登录态写入）。</p>
      </div>
      <PicksAdmin products={ALL_PRODUCTS} showToast={(m) => success(m)} />
    </div>
  );
}

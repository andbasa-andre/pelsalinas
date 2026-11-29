'use client';

import React, { useState } from 'react';
import { ScheduleLegend } from '@/lib/types';
import { 
  Settings, 
  Shield, 
  Plus, 
  Edit3, 
  Trash2, 
  Check, 
  X, 
  Tag, 
  Users 
} from 'lucide-react';

interface TeamsAndLegendsModalProps {
  teams: string[];
  legends: ScheduleLegend[];
  onAddTeam: (teamName: string) => void;
  onUpdateTeam: (oldName: string, newName: string) => void;
  onDeleteTeam: (teamName: string) => void;
  onAddLegend: (legend: ScheduleLegend) => void;
  onUpdateLegend: (codigo: string, updates: Partial<ScheduleLegend>) => void;
  onDeleteLegend: (codigo: string) => void;
}

export const TeamsAndLegendsModal: React.FC<TeamsAndLegendsModalProps> = ({
  teams,
  legends,
  onAddTeam,
  onUpdateTeam,
  onDeleteTeam,
  onAddLegend,
  onUpdateLegend,
  onDeleteLegend
}) => {
  const [activeTab, setActiveTab] = useState<'equipes' | 'legendas'>('equipes');

  // Estados Equipes
  const [newTeamName, setNewTeamName] = useState('');
  const [editingTeamOld, setEditingTeamOld] = useState<string | null>(null);
  const [editingTeamNew, setEditingTeamNew] = useState('');

  // Estados Legendas
  const [newLegend, setNewLegend] = useState<ScheduleLegend>({
    codigo: '',
    descricao: '',
    conta_como_servico: true,
    cor_badge: 'bg-indigo-600 text-white font-bold'
  });
  const [isAddingLegend, setIsAddingLegend] = useState(false);
  const [editingLegendCode, setEditingLegendCode] = useState<string | null>(null);
  const [editLegendData, setEditLegendData] = useState<ScheduleLegend>({
    codigo: '',
    descricao: '',
    conta_como_servico: true,
    cor_badge: ''
  });

  const handleAddTeamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    onAddTeam(newTeamName.trim());
    setNewTeamName('');
  };

  const handleUpdateTeamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeamOld || !editingTeamNew.trim()) return;
    onUpdateTeam(editingTeamOld, editingTeamNew.trim());
    setEditingTeamOld(null);
    setEditingTeamNew('');
  };

  const handleAddLegendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLegend.codigo.trim() || !newLegend.descricao.trim()) return;
    onAddLegend(newLegend);
    setNewLegend({
      codigo: '',
      descricao: '',
      conta_como_servico: true,
      cor_badge: 'bg-indigo-600 text-white font-bold'
    });
    setIsAddingLegend(false);
  };

  const handleUpdateLegendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLegendCode) return;
    onUpdateLegend(editingLegendCode, editLegendData);
    setEditingLegendCode(null);
  };

  return (
    <div className="space-y-5">
      
      {/* Cabeçalho */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-slate-200">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Configurações Operacionais da Escala
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personalize o catálogo de equipes operacionais e as legendas de serviço.
            </p>
          </div>
        </div>

        {/* Tabs de Seleção */}
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            onClick={() => setActiveTab('equipes')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'equipes'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Equipes ({teams.length})</span>
          </button>
          
          <button
            onClick={() => setActiveTab('legendas')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'legendas'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Legendas ({legends.length})</span>
          </button>
        </div>
      </div>

      {/* ABA: EQUIPES OPERACIONAIS */}
      {activeTab === 'equipes' && (
        <div className="space-y-4">
          
          {/* Form Adicionar Equipe */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <form onSubmit={handleAddTeamSubmit} className="flex items-center gap-2">
              <input
                type="text"
                required
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value.toUpperCase())}
                placeholder="Nome da nova equipe (ex: TÁTICO MÓVEL, GEPMOR, RP 3...)"
                className="flex-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                className="inline-flex items-center px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-sm shrink-0"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Adicionar Equipe
              </button>
            </form>
          </div>

          {/* Grid de Equipes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {teams.map((t) => (
              <div 
                key={t}
                className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between"
              >
                {editingTeamOld === t ? (
                  <form onSubmit={handleUpdateTeamSubmit} className="flex items-center space-x-1.5 w-full">
                    <input
                      type="text"
                      value={editingTeamNew}
                      onChange={(e) => setEditingTeamNew(e.target.value.toUpperCase())}
                      className="flex-1 text-xs bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-slate-900 dark:text-white"
                      autoFocus
                    />
                    <button type="submit" className="p-1 text-emerald-600 hover:bg-emerald-50 rounded">
                      <Check className="w-4 h-4" />
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setEditingTeamOld(null)}
                      className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center space-x-2">
                      <Shield className="w-3.5 h-3.5 text-sky-600" />
                      <span>{t}</span>
                    </div>

                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => { setEditingTeamOld(t); setEditingTeamNew(t); }}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        title="Renomear equipe"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Remover a equipe ${t}?`)) {
                            onDeleteTeam(t);
                          }
                        }}
                        className="p-1 text-rose-500 hover:text-rose-700"
                        title="Excluir equipe"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

        </div>
      )}

      {/* ABA: LEGENDAS DE SERVIÇO */}
      {activeTab === 'legendas' && (
        <div className="space-y-4">
          
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Legendas utilizadas para o preenchimento da matriz de escala diária.
            </p>
            {!isAddingLegend && !editingLegendCode && (
              <button
                onClick={() => setIsAddingLegend(true)}
                className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Nova Legenda
              </button>
            )}
          </div>

          {/* Form Adicionar Nova Legenda */}
          {isAddingLegend && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border-2 border-sky-500 shadow-md space-y-3">
              <h3 className="font-bold text-xs text-slate-900 dark:text-white">Cadastrar Nova Legenda</h3>
              <form onSubmit={handleAddLegendSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">Código (Ex: SD, SO, F)</label>
                  <input
                    type="text"
                    required
                    value={newLegend.codigo}
                    onChange={(e) => setNewLegend({ ...newLegend, codigo: e.target.value.toUpperCase() })}
                    placeholder="Código"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">Descrição</label>
                  <input
                    type="text"
                    required
                    value={newLegend.descricao}
                    onChange={(e) => setNewLegend({ ...newLegend, descricao: e.target.value })}
                    placeholder="Descrição da situação de escala"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-3 flex items-center justify-between pt-2">
                  <label className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newLegend.conta_como_servico}
                      onChange={(e) => setNewLegend({ ...newLegend, conta_como_servico: e.target.checked })}
                      className="rounded text-sky-600"
                    />
                    <span>Conta como dia de serviço operacional</span>
                  </label>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingLegend(false)}
                      className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-700 dark:text-slate-300"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-semibold bg-sky-600 text-white rounded-lg"
                    >
                      Salvar Legenda
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Form Editar Legenda */}
          {editingLegendCode && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border-2 border-amber-500 shadow-md space-y-3">
              <h3 className="font-bold text-xs text-slate-900 dark:text-white">Editar Legenda [{editingLegendCode}]</h3>
              <form onSubmit={handleUpdateLegendSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">Descrição</label>
                  <input
                    type="text"
                    required
                    value={editLegendData.descricao}
                    onChange={(e) => setEditLegendData({ ...editLegendData, descricao: e.target.value })}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-3 flex items-center justify-between pt-2">
                  <label className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editLegendData.conta_como_servico}
                      onChange={(e) => setEditLegendData({ ...editLegendData, conta_como_servico: e.target.checked })}
                      className="rounded text-sky-600"
                    />
                    <span>Conta como dia de serviço operacional</span>
                  </label>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => setEditingLegendCode(null)}
                      className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-700 dark:text-slate-300"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg"
                    >
                      Salvar Alterações
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Tabela de Legendas */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-3 w-20 text-center">Badge</th>
                  <th className="p-3">Código</th>
                  <th className="p-3">Descrição da Situação</th>
                  <th className="p-3 text-center">Conta Serviço?</th>
                  <th className="p-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {legends.map((leg) => (
                  <tr key={leg.codigo} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${leg.cor_badge}`}>
                        {leg.codigo}
                      </span>
                    </td>
                    <td className="p-3 font-bold text-slate-900 dark:text-white">
                      {leg.codigo}
                    </td>
                    <td className="p-3 text-slate-700 dark:text-slate-300">
                      {leg.descricao}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        leg.conta_como_servico
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}>
                        {leg.conta_como_servico ? 'SIM (Serviço)' : 'NÃO (Folga/Disp)'}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-1">
                      <button
                        onClick={() => {
                          setEditingLegendCode(leg.codigo);
                          setEditLegendData(leg);
                        }}
                        className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Editar legenda"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Excluir a legenda ${leg.codigo}?`)) {
                            onDeleteLegend(leg.codigo);
                          }
                        }}
                        className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        title="Excluir legenda"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      )}

    </div>
  );
};

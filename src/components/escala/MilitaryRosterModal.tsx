'use client';

import React, { useState } from 'react';
import { EscalaMilitar } from '@/lib/types';
import { 
  Users, 
  UserPlus, 
  Search, 
  Edit3, 
  Trash2, 
  X 
} from 'lucide-react';

interface MilitaryRosterModalProps {
  militares: EscalaMilitar[];
  teams: string[];
  onAddMilitar: (militar: Omit<EscalaMilitar, 'id' | 'ordem'>) => void;
  onUpdateMilitar: (id: string, updates: Partial<EscalaMilitar>) => void;
  onDeleteMilitar: (id: string) => void;
}

export const MilitaryRosterModal: React.FC<MilitaryRosterModalProps> = ({
  militares,
  teams,
  onAddMilitar,
  onUpdateMilitar,
  onDeleteMilitar
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form de inclusão / edição
  const [formData, setFormData] = useState<{
    graduacao: string;
    nome_guerra: string;
    numero_pm: string;
    equipe_padrao: string;
    telefone: string;
    ativo: boolean;
  }>({
    graduacao: 'SD',
    nome_guerra: '',
    numero_pm: '',
    equipe_padrao: '',
    telefone: '',
    ativo: true
  });

  const graduacoes = ['TEN', 'ST', '1º SGT', '2º SGT', '3º SGT', 'SGT', 'CB', 'SD'];

  const filteredMilitares = militares.filter(m => {
    const term = searchTerm.toLowerCase();
    return (
      m.nome_guerra.toLowerCase().includes(term) ||
      m.numero_pm.toLowerCase().includes(term) ||
      m.graduacao.toLowerCase().includes(term) ||
      (m.equipe_padrao || '').toLowerCase().includes(term)
    );
  });

  const handleStartAdd = () => {
    setFormData({
      graduacao: 'SD',
      nome_guerra: '',
      numero_pm: '',
      equipe_padrao: teams[0] || '',
      telefone: '',
      ativo: true
    });
    setEditingId(null);
    setIsAdding(true);
  };

  const handleStartEdit = (m: EscalaMilitar) => {
    setFormData({
      graduacao: m.graduacao,
      nome_guerra: m.nome_guerra,
      numero_pm: m.numero_pm,
      equipe_padrao: m.equipe_padrao || '',
      telefone: m.telefone || '',
      ativo: m.ativo
    });
    setEditingId(m.id);
    setIsAdding(false);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nome_guerra.trim() || !formData.numero_pm.trim()) return;

    if (isAdding) {
      onAddMilitar(formData);
      setIsAdding(false);
    } else if (editingId) {
      onUpdateMilitar(editingId, formData);
      setEditingId(null);
    }
  };

  return (
    <div className="space-y-5">
      
      {/* Cabeçalho do Efetivo */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Users className="w-6 h-6 text-sky-600 dark:text-sky-400" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Efetivo do Pelotão ({militares.length} Militares)
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Gerenciamento do quadro de militares que compõem a escala de serviço.
          </p>
        </div>

        <button
          onClick={handleStartAdd}
          className="inline-flex items-center px-4 py-2 text-xs font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition-colors shrink-0"
        >
          <UserPlus className="w-4 h-4 mr-1.5" />
          Cadastrar Novo Militar
        </button>
      </div>

      {/* Formulário de Inclusão ou Edição */}
      {(isAdding || editingId) && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border-2 border-sky-500 shadow-lg space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {isAdding ? 'Novo Militar do Pelotão' : 'Editar Militar'}
            </h3>
            <button
              onClick={() => { setIsAdding(false); setEditingId(null); }}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveForm} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                Graduação
              </label>
              <select
                value={formData.graduacao}
                onChange={(e) => setFormData({ ...formData, graduacao: e.target.value })}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
              >
                {graduacoes.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                Nome de Guerra
              </label>
              <input
                type="text"
                required
                value={formData.nome_guerra}
                onChange={(e) => setFormData({ ...formData, nome_guerra: e.target.value.toUpperCase() })}
                placeholder="Ex: SILVA"
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                Número PM
              </label>
              <input
                type="text"
                required
                value={formData.numero_pm}
                onChange={(e) => setFormData({ ...formData, numero_pm: e.target.value })}
                placeholder="Ex: 123.456-7"
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                Equipe Padrão
              </label>
              <select
                value={formData.equipe_padrao}
                onChange={(e) => setFormData({ ...formData, equipe_padrao: e.target.value })}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Sem Equipe</option>
                {teams.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex items-center space-x-2 pt-2">
              <label className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.ativo}
                  onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <span>Militar Ativo na Escala</span>
              </label>
            </div>

            <div className="sm:col-span-2 flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => { setIsAdding(false); setEditingId(null); }}
                className="px-3 py-2 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
              >
                Salvar Militar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lista e Tabela de Militares */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        
        {/* Barra de Busca */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome, PM, graduação ou equipe..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <span className="text-xs text-slate-500">
            {filteredMilitares.length} de {militares.length}
          </span>
        </div>

        {/* Tabela de Militares */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="p-3 w-12 text-center">#</th>
                <th className="p-3">Graduação & Nome de Guerra</th>
                <th className="p-3">Número PM</th>
                <th className="p-3">Equipe Padrão</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredMilitares.map((m, idx) => (
                <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="p-3 text-center font-mono text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center space-x-2 font-bold text-slate-900 dark:text-white">
                      <span className="text-sky-600 dark:text-sky-400">{m.graduacao}</span>
                      <span>{m.nome_guerra}</span>
                    </div>
                  </td>
                  <td className="p-3 font-mono text-slate-600 dark:text-slate-400">
                    {m.numero_pm}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                      {m.equipe_padrao || 'Sem Equipe'}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      m.ativo 
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300' 
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                    }`}>
                      {m.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-1">
                    <button
                      onClick={() => handleStartEdit(m)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                      title="Editar militar"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Deseja remover ${m.graduacao} ${m.nome_guerra} do efetivo da escala?`)) {
                          onDeleteMilitar(m.id);
                        }
                      }}
                      className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 transition-colors"
                      title="Excluir militar"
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

    </div>
  );
};

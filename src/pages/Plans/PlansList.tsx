import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Car, Bike, Truck, ChevronDown, FolderPlus, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAssociation } from '../../contexts/AssociationContext';
import PlansManager from '../Pricing/PlansManager';
import FipeTiersManager from '../Pricing/FipeTiersManager';

const PlansList = () => {
  
  const { associationData } = useAssociation();
  const associationId = associationData?.id;
  const [vehicleGroups, setVehicleGroups] = useState<any[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      if (associationId) {
        setIsLoading(true);
        const { data: groups } = await supabase.from('vehicle_groups').select('*').eq('association_id', associationId).order('ordem');
        if (groups && groups.length > 0) {
          setVehicleGroups(groups);
          setActiveGroupId(groups[0].id);
        }
        setIsLoading(false);
      }
    };
    init();
  }, [associationId]);

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[50vh]"><Loader2 size={32} className="animate-spin text-slate-700" /></div>;
  }

  const activeGroup = vehicleGroups.find(g => g.id === activeGroupId);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="premium-title text-3xl md:text-4xl uppercase tracking-tighter mb-2">Planos de Proteção</h1>
          <p className="text-slate-600">Configure os pacotes de benefícios por grupo de veículos.</p>
        </div>
        
        {vehicleGroups.length > 0 && (
          <div className="relative group/dropdown">
            <button className="flex items-center space-x-3 px-5 py-3 bg-slate-100/90 border border-slate-200 rounded-xl shadow-[0_0_15px_rgba(15,23,42,0.12)] text-slate-900 font-bold hover:bg-slate-100 transition-all">
              {activeGroup?.base_type === 'carro' ? <Car size={18} className="text-slate-700" /> : 
               activeGroup?.base_type === 'moto' ? <Bike size={18} className="text-slate-700" /> : 
               <Truck size={18} className="text-slate-700" />}
              <span>{activeGroup?.nome || 'Selecione um Grupo'}</span>
              <ChevronDown size={14} className="text-slate-500 ml-2" />
            </button>
            
            <div className="absolute right-0 top-full mt-2 w-56 bg-slate-100 border border-slate-200 rounded-xl shadow-xl overflow-hidden opacity-0 invisible group-hover/dropdown:opacity-100 group-hover/dropdown:visible transition-all z-50">
              {vehicleGroups.map(g => (
                <button key={g.id} onClick={() => setActiveGroupId(g.id)} className={`w-full text-left px-4 py-3 flex items-center space-x-3 hover:bg-slate-100 transition-colors ${activeGroupId === g.id ? 'bg-slate-100 text-slate-700 font-bold border-l-2 border-slate-300' : 'text-slate-700 border-l-2 border-transparent'}`}>
                  {g.base_type === 'carro' ? <Car size={16} /> : g.base_type === 'moto' ? <Bike size={16} /> : <Truck size={16} />}
                  <span>{g.nome}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {!activeGroupId ? (
        <div className="glass-panel p-16 text-center">
          <FolderPlus size={48} className="text-slate-400 mx-auto mb-4" />
          <h3 className="text-slate-900 font-bold text-xl mb-2">Nenhum Grupo de Veículos Criado</h3>
          <p className="text-slate-500 mb-6">Crie um grupo de veículos primeiro na tela de Precificação.</p>
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          {associationId && (
            activeGroup?.pricing_mode === 'fipe_tiers' ? (
              <FipeTiersManager
                associationId={associationId}
                groupId={activeGroupId}
              />
            ) : (
              <PlansManager
                associationId={associationId}
                groupId={activeGroupId}
                baseType={activeGroup?.base_type}
              />
            )
          )}
        </motion.div>
      )}
    </div>
  );
};

export default PlansList;

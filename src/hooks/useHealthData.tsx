import type { Database } from '@/integrations/supabase/types';
import { monitoring } from '@/integrations/supabase/monitoring';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useToast } from './use-toast';

export const useUserProfile = () => {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data;
    },
    enabled: !!user
  });
};

export const useCreateUserProfile = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (profileData: Omit<Database['public']['Tables']['user_profiles']['Insert'], 'user_id'>) => {
      if (!user) throw new Error('No user found');
      
      const { data, error } = await supabase
        .from('user_profiles')
        .insert({
          user_id: user.id,
          ...profileData
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-profile'] });
      toast({
        title: "Profile Created",
        description: "Your profile has been created successfully."
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });
};

export const useEmergencyContacts = () => {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['emergency-contacts', user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      const { data, error } = await supabase
        .from('emergency_contacts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!user
  });
};

export const useCreateEmergencyContact = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (contactData: Omit<Database['public']['Tables']['emergency_contacts']['Insert'], 'user_id'>) => {
      if (!user) throw new Error('No user found');
      
      const { data, error } = await supabase
        .from('emergency_contacts')
        .insert({
          user_id: user.id,
          ...contactData
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emergency-contacts'] });
      toast({
        title: "Contact Added",
        description: "Emergency contact has been added successfully."
      });
    }
  });
};

export const useMonitoringResults = (limit=1000) => {
 const {user}=useAuth();
 return useQuery({queryKey:['monitoring-results',user?.id,limit],enabled:!!user,refetchInterval:5000,queryFn:async()=>{
  if(!user)return [];
  const {data,error}=await monitoring.from('pg_results').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(limit);
  if(error)throw error;return data??[];
 }});
};
export const usePulseReadings = (limit=100) => {
 const {user}=useAuth();
 return useQuery({queryKey:['hardware-measurements',user?.id,limit],enabled:!!user,refetchInterval:5000,queryFn:async()=>{
  if(!user)return [];
  const {data,error}=await monitoring.from('pg_results').select('*').eq('user_id',user.id).eq('source','hardware').eq('measurement->>valid','true').order('created_at',{ascending:false}).limit(limit);
  if(error)throw error;
  return (data??[]).filter(r=>r.measurement.valid&&Number.isFinite(r.measurement.bpm)).map(r=>({id:r.id,bpm:r.measurement.bpm!,created_at:r.created_at,source:r.source}));
 }});
};

import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { patientProfileApi, PatientProfileData, UpdatePatientProfileData } from '../services/patientProfileApi';
import { useToast } from '@/hooks/use-toast';
import { patientChangeFromError, type PatientChangeConflict } from '@/features/appointment/components/PatientChangeDialog';

export const usePatientProfile = (hospitalId: string, patientId: string) => {
  const [isEditing, setIsEditing] = useState(false);
  // The server asked for a reason or an admin's approval for a correction to name, age or gender.
  const [patientChange, setPatientChange] = useState<PatientChangeConflict | null>(null);
  const lastSaveRef = useRef<UpdatePatientProfileData | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Query for getting patient profile
  const {
    data: patientProfile,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['patient-profile', hospitalId, patientId],
    queryFn: () => patientProfileApi.getPatientProfile(hospitalId, patientId),
    enabled: !!hospitalId && !!patientId,
    retry: 1,
  });

  // Mutation for updating patient profile
  const updateMutation = useMutation({
    mutationFn: (data: UpdatePatientProfileData) => 
      patientProfileApi.updatePatientProfile(hospitalId, patientId, data),
    onSuccess: (response) => {
      toast({
        title: "Success",
        description: response.message || "Patient profile updated successfully",
        variant: "default",
      });
      
      // Invalidate and refetch patient profile data
      queryClient.invalidateQueries({ 
        queryKey: ['patient-profile', hospitalId, patientId] 
      });
      
      setIsEditing(false);
    },
    onError: (error: any) => {
      const conflict = patientChangeFromError(error);
      if (conflict) {
        setPatientChange(conflict);
        return;
      }
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to update patient profile",
        variant: "destructive",
      });
    },
  });

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  const handleSave = (data: UpdatePatientProfileData) => {
    lastSaveRef.current = data;
    updateMutation.mutate(data);
  };

  const confirmPatientChange = (reason: string, identityDocumentSeen: boolean) => {
    setPatientChange(null);
    if (lastSaveRef.current) {
      updateMutation.mutate({ ...lastSaveRef.current, patientChangeReason: reason, patientChangeIdentityDocumentSeen: identityDocumentSeen });
    }
  };

  const dismissPatientChange = () => setPatientChange(null);

  return {
    patientProfile,
    isLoading,
    error,
    isEditing,
    isUpdating: updateMutation.isPending,
    handleEdit,
    handleCancel,
    handleSave,
    patientChange,
    confirmPatientChange,
    dismissPatientChange,
    refetch,
  };
};

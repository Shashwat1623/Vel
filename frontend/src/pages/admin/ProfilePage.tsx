import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '@/store/auth';
import { usersApi } from '@/services/api';

interface ProfileFormValues {
  email: string;
  firstName: string;
  lastName: string;
}

export const ProfilePage = () => {
  const { user } = useAuthStore();

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty }
  } = useForm<ProfileFormValues>();

  /**
   * Sync auth user → form
   * Prevents stale data when page reloads or user updates
   */
  useEffect(() => {
    if (!user) return;

    reset({
      email: user.email,
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? ''
    });
  }, [user, reset]);

  const onSubmit = async (data: ProfileFormValues) => {
    if (!user?.id) return;
    try {
      const res = await usersApi.updateProfile(user.id, {
        firstName: data.firstName,
        lastName: data.lastName
      });

      useAuthStore.getState().setUser(res.data);
      toast.success('Profile updated successfully');
    } catch (err) {
      toast.error('Failed to update profile');
    }
  };

  if (!user) return null; // or loader

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">My Profile</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Email (read-only) */}
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Email</label>
          <input
            type="email"
            {...register('email')}
            disabled
            className="input w-full bg-slate-100 dark:bg-slate-800 cursor-not-allowed"
          />
          <p className="text-xs text-slate-500 mt-1">Email cannot be changed</p>
        </div>

        {/* Name */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1 dark:text-slate-300">First Name</label>
            <input {...register('firstName', { required: true })} className="input w-full" placeholder="John" />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 dark:text-slate-300">Last Name</label>
            <input {...register('lastName', { required: true })} className="input w-full" placeholder="Doe" />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!isDirty}
            onClick={() =>
              reset({
                email: user.email,
                firstName: user.firstName ?? '',
                lastName: user.lastName ?? ''
              })
            }
          >
            Reset
          </button>

          <button type="submit" className="btn btn-primary" disabled={!isDirty || isSubmitting}>
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};

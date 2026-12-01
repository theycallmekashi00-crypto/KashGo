import React from 'react';
import { Bike, Car, Sparkles, Navigation } from 'lucide-react';
import { VehicleType } from '../types';

export const VehicleIcon: React.FC<{ type: VehicleType; className?: string }> = ({
  type,
  className = 'w-5 h-5',
}) => {
  switch (type) {
    case 'bike':
      return <Bike className={className} />;
    case 'rickshaw':
      return <Navigation className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'ac_car':
      return <Sparkles className={className} />;
  }
};

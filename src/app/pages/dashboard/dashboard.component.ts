import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

interface DashboardModule {
  title: string;
  description: string;
  detail: string;
  route: string;
  icon: 'projects' | 'suppliers' | 'products' | 'employees' | 'vehicles' | 'missions';
  color: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent {
  private readonly auth = inject(AuthService);

  readonly modules: DashboardModule[] = [
    {
      title: 'Projets',
      description: 'Suivez l’avancement de vos projets et gardez leurs informations financières accessibles.',
      detail: 'Budgets · dépenses · planning',
      route: '/projects',
      icon: 'projects',
      color: 'green'
    },
    {
      title: 'Fournisseurs',
      description: 'Consultez et mettez à jour les coordonnées de vos partenaires et fournisseurs.',
      detail: 'Contacts · informations',
      route: '/suppliers',
      icon: 'suppliers',
      color: 'orange'
    },
    {
      title: 'Produits',
      description: 'Retrouvez les produits et consultez les informations nécessaires à vos achats.',
      detail: 'Catalogue · données produits',
      route: '/products',
      icon: 'products',
      color: 'blue'
    },
    {
      title: 'Employés',
      description: 'Organisez les tâches de l’équipe et suivez le temps consacré aux activités.',
      detail: 'Équipe · tâches · heures',
      route: '/employees',
      icon: 'employees',
      color: 'purple'
    },
    {
      title: 'Véhicules',
      description: 'Gardez les informations des véhicules et leurs frais de fonctionnement à jour.',
      detail: 'Documents · entretien · frais',
      route: '/vehicles',
      icon: 'vehicles',
      color: 'teal'
    },
    {
      title: 'Missions',
      description: 'Structurez les missions en lots et tâches, puis visualisez leur progression.',
      detail: 'Missions · lots · avancement',
      route: '/missions',
      icon: 'missions',
      color: 'orange'
    }
  ];

  logout(): void {
    this.auth.logout();
    location.href = '/login';
  }
}

import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { XlsxDataService } from '../../core/services/xlsx-data.service';

interface SupplierOption {
  nom: string;
}

interface Product {
  id: string;
  nom: string;
  reference: string;
  image: string;
  prix: number | null;
  lastUpdate: string;
  fournisseur: string;
  categorie: string;
}

type SheetRow = Record<string, unknown>;

const PRODUCTS_KEY = 'project-cost-products';
const SUPPLIERS_KEY = 'project-cost-suppliers';
const PRODUCT_ASSET_FILE = 'produit.xlsx';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="page">
      <header class="topbar">
        <a routerLink="/dashboard" class="logo"><b>PC</b> PROJECT COST</a>
        <nav>
          <a routerLink="/dashboard">Tableau de bord</a>
          <a routerLink="/projects">Projets</a>
          <a routerLink="/suppliers">Fournisseurs</a>
          <a routerLink="/employees">Employés</a>
          <button type="button" (click)="logout()">Quitter</button>
        </nav>
      </header>

      <section class="head">
        <div>
          <small>Archive produit</small>
          <h1>Produits<span>.</span></h1>
          @if (message) { <p>{{ message }}</p> }
        </div>
        <div class="head-actions">
          <label class="import">
            Importer XLSX
            <input type="file" accept=".xlsx,.xls" (change)="importProducts($event)" />
          </label>
          <button type="button" (click)="exportFile()">Exporter XLSX</button>
          <button type="button" (click)="saveFile()">Sauvegarder XLSX</button>
          <button type="button" (click)="printList()">Imprimer PDF</button>
          <button type="button" (click)="openCreateModal()">Nouveau produit</button>
        </div>
      </section>

      <section class="content">
        <div class="filters">
          <label>Nom<input name="filter-nom" [(ngModel)]="filters.nom" (ngModelChange)="currentPage = 1" placeholder="Rechercher" /></label>
          <label>Reference<input name="filter-reference" [(ngModel)]="filters.reference" (ngModelChange)="currentPage = 1" placeholder="Rechercher" /></label>
          <label>Prix<input name="filter-prix" [(ngModel)]="filters.prix" (ngModelChange)="currentPage = 1" placeholder="Rechercher" /></label>
          <label>Last update<input name="filter-lastUpdate" [(ngModel)]="filters.lastUpdate" (ngModelChange)="currentPage = 1" placeholder="Rechercher" /></label>
          <label>Fournisseur<input name="filter-fournisseur" [(ngModel)]="filters.fournisseur" (ngModelChange)="currentPage = 1" placeholder="Rechercher" /></label>
          <label>Catégorie<input name="filter-categorie" [(ngModel)]="filters.categorie" (ngModelChange)="currentPage = 1" placeholder="Rechercher" /></label>
        </div>
        <div class="table-box">
          <table>
            <thead>
              <tr>
                <th>Image</th>
                <th>Nom</th>
                <th>Reference</th>
                <th>Prix</th>
                <th>Last update</th>
                <th>Fournisseur</th>
                <th>Catégorie</th>
                <th class="action-column">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (product of (isPrinting ? products : paginatedProducts); track product.id) {
                <tr>
                  <td class="image-column">
                    <div class="thumb">
                      @if (product.image && imageSource(product.image) && !imageLoadErrors.has(product.id)) {
                        <img [src]="imageSource(product.image)" [alt]="product.nom" (error)="markImageUnavailable(product.id)" />
                      } @else {
                        <span>{{ product.image ? 'Image indisponible' : 'IMG' }}</span>
                      }
                    </div>
                  </td>
                  <td><strong>{{ product.nom }}</strong></td>
                  <td>{{ product.reference || '-' }}</td>
                  <td>{{ formatPrice(product.prix) }}</td>
                  <td>{{ product.lastUpdate || '-' }}</td>
                  <td>{{ product.fournisseur || '-' }}</td>
                  <td>{{ product.categorie || '-' }}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" (click)="openEditModal(product)">Modifier</button>
                      <button type="button" class="danger" (click)="deleteProduct(product.id)">Supprimer</button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="empty">Aucun produit archive.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <div class="pagination">
          <span>{{ pageStart }}–{{ pageEnd }} sur {{ filteredProducts.length }} produit(s)</span>
          <div>
            <button type="button" aria-label="Page précédente" [disabled]="currentPage === 1" (click)="changePage(currentPage - 1)">Précédent</button>
            <span>Page {{ currentPage }} sur {{ totalPages }}</span>
            <button type="button" aria-label="Page suivante" [disabled]="currentPage === totalPages" (click)="changePage(currentPage + 1)">Suivant</button>
          </div>
        </div>
      </section>

      @if (isModalOpen) {
        <div class="modal-backdrop">
          <form class="modal" (ngSubmit)="saveProduct()">
            <h2>{{ editingId ? 'Modifier produit' : 'Ajouter produit' }}</h2>
            <div class="fields">
              <label>Nom<input name="nom" [(ngModel)]="draft.nom" required /></label>
              <label>Reference<input name="reference" [(ngModel)]="draft.reference" required /></label>
              <label>Prix<input name="prix" type="number" min="0" step="0.001" [(ngModel)]="draft.prix" /></label>
              <label>Last update<input name="lastUpdate" type="date" [(ngModel)]="draft.lastUpdate" /></label>
              <label>Fournisseur
                <select name="fournisseur" [(ngModel)]="draft.fournisseur">
                  <option value="">Non renseigne</option>
                  @for (supplier of suppliers; track supplier.nom) { <option [value]="supplier.nom">{{ supplier.nom }}</option> }
                </select>
              </label>
              <label>Catégorie
                <select name="categorie" [(ngModel)]="draft.categorie">
                  <option value="">Non renseignée</option>
                  @for (category of categories; track category) { <option [value]="category">{{ category }}</option> }
                </select>
              </label>
              <label>Image<input name="image" [(ngModel)]="draft.image" placeholder="URL image" /></label>
            </div>
            <div class="preview">
              @if (imageSource(draft.image)) {
                <img [src]="imageSource(draft.image)" [alt]="draft.nom || 'Image produit'" />
              } @else {
                <span>Apercu image</span>
              }
            </div>
            <div class="actions">
              <button type="button" class="ghost" (click)="closeModal()">Annuler</button>
              <button type="submit">{{ editingId ? 'Enregistrer' : 'Ajouter' }}</button>
            </div>
          </form>
        </div>
      }
    </main>
  `,
  styles: [`
    :host { display:block; }
    .page { min-height:100vh; background:#f7f4ed; color:#17221f; }
    .topbar { height:72px; display:flex; align-items:center; justify-content:space-between; padding:0 clamp(20px,6vw,90px); border-bottom:1px solid #d9ddd4; background:#fffaf2; }
    .logo, nav a, nav button { color:#354740; font:700 12px 'Courier New',monospace; text-decoration:none; }
    .logo b, .head span, small { color:#de6948; }
    nav, .head-actions, .actions, .row-actions { display:flex; align-items:center; gap:12px; }
    nav { gap:20px; }
    nav button { border:0; border-left:1px solid #bec8be; padding-left:20px; background:none; cursor:pointer; }
    .head { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; padding:48px clamp(20px,7vw,96px) 32px; background:#2f5148; color:#fff9ef; }
    .head p { margin:12px 0 0; color:#c8d5ce; }
    small { display:block; margin-bottom:12px; font:700 11px 'Courier New',monospace; letter-spacing:1.4px; text-transform:uppercase; }
    h1 { margin:0; font:700 clamp(42px,7vw,76px)/.95 Georgia,serif; letter-spacing:0; }
    button, .import { border:0; background:#de6948; color:#fff9ef; padding:12px 14px; font:700 12px 'Courier New',monospace; cursor:pointer; }
    .import { position:relative; display:inline-flex; align-items:center; min-height:40px; box-sizing:border-box; }
    .import input { display:none; }
    .content { padding:28px clamp(20px,7vw,96px) 70px; }
    .filters { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; margin-bottom:18px; }
    .filters label { min-width:0; }
    .filters input { padding:9px 10px; }
    .table-box { overflow:auto; border:1px solid #d9ddd4; background:#fffdf8; }
    .pagination { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-top:14px; color:#52645d; font:700 12px 'Courier New',monospace; }
    .pagination div { display:flex; align-items:center; gap:10px; }
    .pagination button { padding:9px 10px; }
    .pagination button:disabled { opacity:.45; cursor:not-allowed; }
    table { width:100%; min-width:940px; border-collapse:collapse; }
    th, td { padding:13px 12px; border-bottom:1px solid #e5e7df; text-align:left; vertical-align:middle; }
    th { color:#52645d; background:#eef1eb; font:700 11px 'Courier New',monospace; text-transform:uppercase; }
    td { color:#33453f; line-height:1.45; }
    .thumb { width:58px; aspect-ratio:1; display:grid; place-items:center; background:#eef1eb; color:#87918c; overflow:hidden; font:700 10px 'Courier New',monospace; text-align:center; }
    .thumb img, .preview img { width:100%; height:100%; object-fit:cover; display:block; }
    .row-actions { align-items:center; }
    .row-actions button, .ghost { background:#fff; border:1px solid #bec8be; color:#354740; padding:9px 10px; }
    .row-actions .danger { border-color:#efb4a6; color:#a43d28; }
    .empty { text-align:center; color:#68766e; }
    .modal-backdrop { position:fixed; inset:0; display:grid; place-items:center; padding:24px; background:rgba(23,34,31,.42); }
    .modal { width:min(680px,94vw); max-height:calc(100vh - 48px); overflow:auto; border:1px solid #d9ddd4; background:#fffdf8; padding:22px; box-shadow:0 18px 48px rgba(23,34,31,.24); }
    h2 { margin:0; font:700 28px Georgia,serif; letter-spacing:0; }
    .fields { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; margin-top:18px; }
    label { display:grid; gap:6px; color:#52645d; font-size:12px; font-weight:700; }
    input, select { width:100%; border:1px solid #c8d0c8; background:#fff; color:#17221f; padding:11px 12px; font:14px Arial,sans-serif; box-sizing:border-box; }
    input:focus, select:focus { outline:2px solid rgba(222,105,72,.18); border-color:#de6948; }
    .preview { width:118px; aspect-ratio:1; display:grid; place-items:center; margin-top:16px; background:#eef1eb; color:#87918c; overflow:hidden; font:700 11px 'Courier New',monospace; }
    .actions { justify-content:flex-end; margin-top:18px; }
    @media (max-width:760px) { nav, .head, .head-actions { flex-wrap:wrap; } .head { display:block; } .head-actions { margin-top:22px; } .fields { grid-template-columns:1fr; } }
    @media print {
      .topbar, .head-actions, .row-actions, .modal-backdrop, .filters, .pagination, .action-column { display:none !important; }
      .page, .head, .content, .table-box { background:#fff !important; color:#000 !important; }
      .head { padding:0 0 20px; }
      .head h1, .head p { color:#000 !important; }
      .content { padding:0; }
      .table-box { border:0; overflow:visible; }
      table { min-width:0; }
      th { background:#eee !important; color:#000 !important; }
      td, th { border-color:#999; }
    }
  `]
})
export class ProductsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly xlsxData = inject(XlsxDataService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly categories = ['Électrique', 'Automatisme', 'Inox', 'Autre', 'Pneumatique', 'Pompe', 'Vannes', 'Variateur'];
  readonly pageSize = 10;
  readonly imageLoadErrors = new Set<string>();
  suppliers: SupplierOption[] = [];
  products: Product[] = [];
  currentPage = 1;
  editingId = '';
  isModalOpen = false;
  isPrinting = false;
  message = '';
  draft: Product = this.emptyProduct();
  filters: Record<'nom' | 'reference' | 'prix' | 'lastUpdate' | 'fournisseur' | 'categorie', string> = {
    nom: '', reference: '', prix: '', lastUpdate: '', fournisseur: '', categorie: ''
  };

  get filteredProducts(): Product[] {
    return this.products.filter((product) => Object.entries(this.filters).every(([field, value]) => {
      const filter = this.normalizeKey(value);
      if (!filter) return true;
      return this.normalizeKey(String(product[field as keyof Product] ?? '')).includes(filter);
    }));
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredProducts.length / this.pageSize));
  }

  get pageStart(): number {
    return this.filteredProducts.length ? (this.currentPage - 1) * this.pageSize + 1 : 0;
  }

  get pageEnd(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredProducts.length);
  }

  get paginatedProducts(): Product[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredProducts.slice(start, start + this.pageSize);
  }

  changePage(page: number): void {
    this.currentPage = Math.max(1, Math.min(page, this.totalPages));
  }

  async ngOnInit(): Promise<void> {
    this.refreshSuppliers();
    this.products = [];

    try {
      const rows = await this.xlsxData.importAsset<SheetRow>(`assets/${encodeURIComponent(PRODUCT_ASSET_FILE)}`);
      this.products = rows
        .map((row) => this.productFromRow(row))
        .filter((product) => product.nom || product.reference);
      this.currentPage = 1;
    } catch {
      this.products = [];
    }
  }

  openCreateModal(): void {
    this.refreshSuppliers();
    this.editingId = '';
    this.draft = this.emptyProduct();
    this.isModalOpen = true;
  }

  openEditModal(product: Product): void {
    this.refreshSuppliers();
    this.editingId = product.id;
    this.draft = { ...product };
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.editingId = '';
    this.draft = this.emptyProduct();
  }

  saveProduct(): void {
    const product = { ...this.draft, id: this.editingId || crypto.randomUUID(), prix: this.toNumber(this.draft.prix) };
    const isNewProduct = !this.editingId;
    this.products = this.editingId
      ? this.products.map((item) => item.id === this.editingId ? product : item)
      : [product, ...this.products];
    this.persist();
    this.currentPage = isNewProduct ? 1 : Math.min(this.currentPage, this.totalPages);
    this.closeModal();
    this.message = `${product.nom} enregistre.`;
  }

  deleteProduct(id: string): void {
    this.products = this.products.filter((product) => product.id !== id);
    this.currentPage = Math.min(this.currentPage, this.totalPages);
    this.persist();
  }

  async importProducts(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!/\.xlsx?$/i.test(file.name)) {
      this.message = 'Selectionnez un fichier Excel au format .xlsx ou .xls.';
      input.value = '';
      return;
    }

    try {
      const rows = await this.xlsxData.importSheet<SheetRow>(file);
      const imported = rows.map((row) => this.productFromRow(row)).filter((product) => product.nom || product.reference);
      this.products = imported;
      this.persist();
      this.currentPage = 1;
      this.message = `${imported.length} produit(s) importe(s) depuis ${file.name}.`;
    } catch {
      this.message = 'Impossible de lire le fichier produits.';
    } finally {
      input.value = '';
    }
  }

  async saveFile(): Promise<void> {
    const rows = this.products.map(({ id, ...product }) => product);

    try {
      await this.xlsxData.saveSheetToAssets(PRODUCT_ASSET_FILE, 'Produits', rows);
      this.message = `${rows.length} produit(s) sauvegarde(s) dans ${PRODUCT_ASSET_FILE}.`;
    } catch {
      this.message = `Impossible de sauvegarder ${PRODUCT_ASSET_FILE}.`;
    }
  }

  exportFile(): void {
    const rows = this.products.map(({ id, ...product }) => product);
    this.xlsxData.exportSheet('produits.xlsx', 'Produits', rows);
    this.message = `${rows.length} produit(s) exporte(s) dans produits.xlsx.`;
  }

  printList(): void {
    this.isPrinting = true;
    this.changeDetector.detectChanges();

    try {
      window.print();
    } finally {
      this.isPrinting = false;
      this.changeDetector.detectChanges();
    }
  }

  formatPrice(value: number | null): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'TND', minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Number(value || 0));
  }

  imageSource(value: string): string {
    const source = value.trim();
    if (/^[a-z]:[\\/]/i.test(source) || source.startsWith('\\\\')) return '';
    if (source.startsWith('//')) return `https:${source}`;
    if (/^www\./i.test(source)) return `https://${source}`;
    return source.replace(/\\/g, '/');
  }

  markImageUnavailable(productId: string): void {
    this.imageLoadErrors.add(productId);
  }

  logout(): void {
    this.auth.logout();
    location.href = '/login';
  }

  private emptyProduct(): Product {
    return { id: '', nom: '', reference: '', image: '', prix: null, lastUpdate: new Date().toISOString().slice(0, 10), fournisseur: '', categorie: '' };
  }

  private productFromRow(row: SheetRow): Product {
    return {
      id: crypto.randomUUID(),
      nom: this.cell(row, ['nom', 'name', 'produit', 'product', 'designation']),
      reference: this.cell(row, ['reference', 'ref', 'code']),
      image: this.cell(row, ['image', 'imageproduit', 'produitimage', 'photo', 'urlimage', 'imageurl']),
      prix: this.toNumber(this.cell(row, ['prix', 'price', 'montant'])),
      lastUpdate: this.formatDate(this.cell(row, ['lastupdate', 'lastupdated', 'derniereupdate', 'dernieremiseajour', 'date'])),
      fournisseur: this.cell(row, ['fournisseur', 'supplier', 'vendor']),
      categorie: this.cell(row, ['categorie', 'category', 'famille', 'type'])
    };
  }

  private cell(row: SheetRow, names: string[]): string {
    const entry = Object.entries(row).find(([key]) => names.includes(this.normalizeKey(key)));
    return String(entry?.[1] ?? '').trim();
  }

  private normalizeKey(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  private toNumber(value: unknown): number | null {
    if (value === null || value === '') return null;
    const numberValue = Number(String(value).replace(',', '.'));
    return Number.isFinite(numberValue) ? numberValue : null;
  }

  private formatDate(value: string): string {
    if (!value) return new Date().toISOString().slice(0, 10);
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 10);
  }

  private mergeByReference(current: Product[], imported: Product[]): Product[] {
    const merged = [...current];
    for (const product of imported) {
      const key = this.normalizeKey(product.reference || product.nom);
      const index = merged.findIndex((item) => this.normalizeKey(item.reference || item.nom) === key);
      if (index >= 0) {
        merged[index] = { ...product, id: merged[index].id };
      } else {
        merged.unshift(product);
      }
    }
    return merged;
  }

  private refreshSuppliers(): void {
    this.suppliers = this.loadSuppliers();
  }

  private loadProducts(): Product[] {
    try {
      return JSON.parse(localStorage.getItem(PRODUCTS_KEY) ?? '[]') as Product[];
    } catch {
      return [];
    }
  }

  private loadSuppliers(): SupplierOption[] {
    try {
      return JSON.parse(localStorage.getItem(SUPPLIERS_KEY) ?? '[]') as SupplierOption[];
    } catch {
      return [];
    }
  }

  private persist(): void {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(this.products));
  }
}

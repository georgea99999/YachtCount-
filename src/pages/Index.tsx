// @refresh reset
import { useEffect, useState } from 'react';
import { useInventoryStores } from '@/hooks/useInventoryStores';
import { itemsInStore } from '@/lib/inventoryStores';
import { InventoryImportItem } from '@/lib/inventoryImport';
import { TabType } from '@/types/inventory';
import { useInventory } from '@/hooks/useInventory';
import { useDeckOrder } from '@/hooks/useDeckOrder';
import Header from '@/components/Header';
import Sidebar from '@/components/Sidebar';
import StockList from '@/components/inventory/StockList';
import MonthlyReport from '@/components/reports/MonthlyReport';
import DeckOrderList from '@/components/deckorder/DeckOrderList';
import TaskList from '@/components/tasks/TaskList';
import UndoNotification from '@/components/UndoNotification';
import FloatingAddButton from '@/components/FloatingAddButton';
import { toast } from 'sonner';
import { useCrew } from '@/hooks/useCrew';
import { CrewPanel } from '@/components/CrewPanel';

interface IndexProps {
  onLogout?: () => void;
}

const Index = ({ onLogout }: IndexProps) => {
  const {crew,loading:crewLoading,refresh:refreshCrew}=useCrew();
  const hierarchy = useInventoryStores(crew?.vesselId);
  const [selectedStore, setSelectedStore] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('stock');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);

  // Keep the sidebar rail starting exactly below the sticky header.
  // Re-runs when crewLoading flips because the header only renders once crew resolves.
  useEffect(() => {
    if (crewLoading) return;
    const el = document.getElementById('yc-app-header');
    if (!el) return;
    const update = () => setHeaderHeight(el.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [crewLoading]);
  
  const {
    stockItems,
    filteredItems,
    deletedItems,
    notifications,
    customBoxes,
    searchTerm,
    setSearchTerm,
    selectedBox,
    setSelectedBox,
    totalItems,
    totalQuantity,
    availableMonths,
    usageHistory,
    addStockItem,
    addStockItems,
    updateStockQuantity,
    updateStockQuantityDirect,
    editStockItem,
    deleteStockItem,
    undoDelete,
    getMonthlyUsage,
    clearNotifications,
    addCustomBox,
    renameBox,
    deleteBox,
    restoreFromNotification,
  } = useInventory(crew?.vesselId);

  const {
    orderItems,
    addOrderItem,
    updateOrderItem,
    deleteOrderItem,
    clearOrderItems,
  } = useDeckOrder(crew?.vesselId);

  const scopedStock = itemsInStore(stockItems, hierarchy.boxes, selectedStore);
  const changeStore = (value: string) => { setSelectedStore(value); setSelectedBox(''); localStorage.setItem('yc_last_store', value); };
  // Stock Take is always scoped to one real store: restore this device's last store, else the first.
  useEffect(() => {
    const ids = hierarchy.stores.map(s => s.id);
    if (!ids.length || ids.includes(selectedStore)) return;
    const saved = localStorage.getItem('yc_last_store') ?? '';
    setSelectedStore(ids.includes(saved) ? saved : ids[0]);
    setSelectedBox('');
  }, [hierarchy.stores, selectedStore, setSelectedBox]);
  const importItems = async (rows: InventoryImportItem[]) => {
    const assignments = new Map<string, string>();
    for (const row of rows) {
      const store = row.store ? hierarchy.stores.find(s => s.name.toLowerCase() === row.store?.toLowerCase()) : undefined;
      if (row.store && !store) { toast.error(`Create store “${row.store}” before importing.`); return false; }
      const target = store?.id ?? (selectedStore === 'unassigned' ? '' : selectedStore);
      const box = hierarchy.boxes.find(b => b.name === row.box);
      if ((assignments.has(row.box) && assignments.get(row.box) !== target) || (box && (box.store_id ?? '') !== target && (row.store || selectedStore))) {
        toast.error(`Box “${row.box}” belongs to another store. Move it in Manage stores first.`); return false;
      }
      assignments.set(row.box, box?.store_id ?? target);
    }
    for (const [name, store] of assignments) {
      if (!hierarchy.boxes.some(b => b.name === name) && !await hierarchy.createBox(name, store)) return false;
    }
    const result = await addStockItems(rows); await hierarchy.refresh(); return result;
  };

  const handleBoxChange = (value: string) => {
    setSelectedBox(value === 'all' ? '' : value);
  };

  // Search only belongs to Stock Take, so drop any stale query on tab change.
  const handleTabChange = (tab: TabType) => {
    if (tab !== 'stock') setSearchTerm('');
    setActiveTab(tab);
  };

  const handleSendToDeckOrder = (item: Omit<typeof orderItems[0], 'id'>) => {
    addOrderItem(item);
    toast.success(`"${item.productName}" added to Deck Order`);
  };

  if(crewLoading) return <div className="p-6 text-muted-foreground">Loading crew…</div>;
  if(!crew) return <div className="min-h-screen bg-background"><CrewPanel setup onReady={()=>{void refreshCrew();}} /></div>;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <Header
        activeTab={activeTab}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onMenuClick={() => setSidebarOpen(true)}
        notifications={notifications}
        onClearNotifications={clearNotifications}
        onRestoreItem={restoreFromNotification}
        onLogout={onLogout}
        canManageNotifications={crew.canDeleteItems}
        onOpenReports={crew.canDeleteItems ? () => setActiveTab('reports') : undefined}
        crewName={crew.username}
        vesselName={crew.vesselName}
        crewRole={crew.owner ? 'Admin' : crew.canDeleteItems ? 'Junior admin' : 'Crew member'}
      />

      <div className="flex flex-1 relative">
        {/* Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onLogout={onLogout}
          headerHeight={headerHeight}
        />

        {/* Main Content */}
        <main className="flex-1 md:ml-16 flex flex-col overflow-hidden">
          {/* Tab Content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'stock' && (
              <StockList vesselName={crew.vesselName}
                items={itemsInStore(filteredItems, hierarchy.boxes, selectedStore)}
                allItems={scopedStock}
                allVesselItems={stockItems}
                hierarchy={hierarchy}
                selectedStore={selectedStore}
                onStoreChange={changeStore}
                canManageStores={crew.owner}
                searchTerm={searchTerm}
                selectedBox={selectedBox}
                onBoxChange={handleBoxChange}
                onUpdateQuantity={updateStockQuantity}
                onUpdateQuantityDirect={updateStockQuantityDirect}
                onEditItem={editStockItem}
                onDelete={deleteStockItem}
                canDelete={crew.canDeleteItems}
                totalItems={scopedStock.length}
                totalQuantity={scopedStock.reduce((sum,i)=>sum+i.quantity,0)}
                onSendToDeckOrder={handleSendToDeckOrder}
                usageHistory={usageHistory}
                onImportItems={importItems}
              />
            )}

            {activeTab === 'deckOrder' && (
              <DeckOrderList
                items={orderItems}
                onAddItem={addOrderItem}
                onUpdateItem={updateOrderItem}
                onDeleteItem={deleteOrderItem}
                onClearAll={clearOrderItems}
                canDelete={crew.canDeleteItems}
              />
            )}

            {activeTab === 'tasks' && <TaskList />}

            {activeTab === 'reports' && crew.canDeleteItems && (
              <MonthlyReport
                usageHistory={usageHistory}
                availableMonths={availableMonths}
                getMonthlyUsage={getMonthlyUsage}
              />
            )}
          </div>
        </main>
      </div>

      {/* Floating Add Button - only show on stock tab */}
      {activeTab === 'stock' && (
        <FloatingAddButton 
          onAddItem={addStockItem}
          onAddItems={addStockItems}
          customBoxes={customBoxes}
          existingBoxes={Array.from(new Set(stockItems.map(i => i.box)))}
          onAddCustomBox={async name => { await hierarchy.createBox(name, selectedStore === 'unassigned' ? '' : selectedStore); }}
          stores={hierarchy.stores}
          storeBoxes={hierarchy.boxes}
          selectedStore={selectedStore}
          onCreateStore={crew.owner ? hierarchy.saveStore : undefined}
          onCreateStoreBox={hierarchy.createBox}
          canDeleteBoxes={crew.owner}
          onDeleteBox={async name => { const result=await deleteBox(name); await hierarchy.refresh(); return result; }}
          onRenameBox={async (oldName,newName) => { await renameBox(oldName,newName); await hierarchy.refresh(); }}
        />
      )}

      {/* Undo Notification */}
      <UndoNotification
        show={deletedItems.length > 0}
        onUndo={undoDelete}
        onDismiss={() => {}}
      />
    </div>
  );
};

export default Index;

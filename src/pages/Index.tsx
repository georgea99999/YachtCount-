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
import { resolveLockerLink } from '@/lib/lockerQr';
import { resolveLockerScan } from '@/lib/lockerScan';
import LockerScanner from '@/components/LockerScanner';

interface IndexProps {
  onLogout?: () => void;
}

const Index = ({ onLogout }: IndexProps) => {
  const {crew,loading:crewLoading,refresh:refreshCrew}=useCrew();
  const hierarchy = useInventoryStores(crew?.vesselId);
  const [selectedStore, setSelectedStore] = useState('');
  const [selectedLocker,setSelectedLocker]=useState('');
  const [pendingLockerLink] = useState(() => new URLSearchParams(window.location.search));
  const [lockerLinkApplied, setLockerLinkApplied] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('stock');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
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
  useEffect(() => {
    if (lockerLinkApplied || !pendingLockerLink.has('locker')) return;
    const location = resolveLockerLink(pendingLockerLink, hierarchy.stores, hierarchy.lockers);
    if (!location) return;
    setSelectedStore(location.store);
    setSelectedLocker(location.locker);
    setSelectedBox('');
    setSearchTerm('');
    setActiveTab('stock');
    localStorage.setItem('yc_last_store', location.store);
    setLockerLinkApplied(true);
    const url = new URL(window.location.href);
    url.searchParams.delete('store'); url.searchParams.delete('locker');
    window.history.replaceState(window.history.state, '', url);
  }, [hierarchy.stores, hierarchy.lockers, pendingLockerLink, lockerLinkApplied, setSelectedBox, setSearchTerm]);
  const changeStore = (value: string) => { setSelectedStore(value); setSelectedLocker(''); setSelectedBox(''); localStorage.setItem('yc_last_store', value); };
  // Stock Take is always scoped to one real store: restore this device's last store, else the first.
  useEffect(() => {
    if (!lockerLinkApplied && resolveLockerLink(pendingLockerLink, hierarchy.stores, hierarchy.lockers)) return;
    const ids = hierarchy.stores.map(s => s.id);
    if (!ids.length) { setSelectedStore(''); setSelectedLocker(''); setSelectedBox(''); return; }
    if (ids.includes(selectedStore)) return;
    const saved = localStorage.getItem('yc_last_store') ?? '';
    setSelectedStore(ids.includes(saved) ? saved : ids[0]);
    setSelectedBox('');
  }, [hierarchy.stores, hierarchy.lockers, selectedStore, setSelectedBox, pendingLockerLink, lockerLinkApplied]);
  const importItems = async (rows: InventoryImportItem[]) => {
    await hierarchy.ensureImportLocations(rows, selectedStore, crew?.owner ?? false);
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
        onOpenScanner={() => setScannerOpen(true)}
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
      <LockerScanner open={scannerOpen} onOpenChange={setScannerOpen} onScan={text => {
        const location = resolveLockerScan(text, hierarchy.stores, hierarchy.lockers);
        if (!location) return false;
        setSelectedStore(location.store);
        setSelectedLocker(location.locker);
        setSelectedBox('');
        setSearchTerm('');
        setActiveTab('stock');
        setSidebarOpen(false);
        localStorage.setItem('yc_last_store', location.store);
        toast.success('Locker opened');
        return true;
      }} />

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
                items={searchTerm.trim() ? filteredItems : itemsInStore(filteredItems, hierarchy.boxes, selectedStore)}
                allItems={scopedStock}
                allVesselItems={stockItems}
                hierarchy={hierarchy}
                selectedStore={selectedStore}
                selectedLocker={selectedLocker}
                onLockerChange={v=>{setSelectedLocker(v);setSelectedBox('');}}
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
                vesselName={crew.vesselName}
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
                vesselName={crew.vesselName}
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
          onAddCustomBox={async name => { await hierarchy.createBox(name, selectedStore,selectedLocker); }}
          stores={hierarchy.stores}
          lockers={hierarchy.lockers}
          selectedLocker={selectedLocker}
          onCreateLocker={crew.owner ? hierarchy.saveLocker : undefined}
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

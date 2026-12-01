(() => {
  "use strict";
  const internals = window.BusPassInternals;
  if (!internals || !window.L) return;
  const { state, MapManager, getPointById, escapeHtml } = internals;
  let clusterLayer = null;
  let scheduled = false;
  let initialized = false;
  const bus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18v3m8-3v3M8 15h.01M16 15h.01M3 8v4m18-4v4M9 6h6"/></svg>';

  MapManager.createMarkerIcon = function(point) {
    const terminal = point.type === "terminal";
    return L.divIcon({
      className: "bp-map-marker",
      html: terminal ? '<div class="bp-terminal-marker">' + bus + '</div>' : '<div class="bp-stop-marker"></div>',
      iconSize: terminal ? [32,32] : [14,14],
      iconAnchor: terminal ? [16,16] : [7,7],
      popupAnchor: terminal ? [0,-15] : [0,-7]
    });
  };

  function updateClusters() {
    scheduled = false;
    if (!state.map || !clusterLayer) return;
    const map = state.map;
    const zoom = map.getZoom();
    clusterLayer.clearLayers();
    const cells = new Map();
    // Keep original Leaflet markers on the map: search and line filters still own visibility.
    // At close zoom or while showing a custom itinerary, show each original stop.
    const clusterEnabled = zoom < 16 && !state.customRouteActive;
    const cellSize = 63;
    state.markers.forEach((marker, id) => {
      const element = marker.getElement();
      if (element) element.classList.remove("bp-cluster-hidden");
      if (!clusterEnabled || !map.hasLayer(marker)) return;
      const point = getPointById(id);
      if (!point || point.type === "terminal" || marker.isPopupOpen() || !element) return;
      const ll = marker.getLatLng();
      const pixel = map.project(ll, zoom);
      const key = Math.floor(pixel.x/cellSize) + ":" + Math.floor(pixel.y/cellSize);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({marker, ll, element, pixel});
    });
    cells.forEach(group => {
      if (group.length < 2) return;
      let x=0, y=0;
      group.forEach(item => {
        x+=item.pixel.x; y+=item.pixel.y;
        item.element.classList.add("bp-cluster-hidden");
      });
      const center = map.unproject(L.point(x/group.length,y/group.length),zoom);
      const size = group.length >= 20 ? 52 : group.length >= 8 ? 45 : 38;
      const icon = L.divIcon({
        className:"bp-cluster-icon",
        html:String(group.length),
        iconSize:[size,size],
        iconAnchor:[size/2,size/2]
      });
      const marker = L.marker(center,{icon,keyboard:true,title:group.length+" pontos de parada. Clique para ampliar.",zIndexOffset:150});
      marker.on("click", () => {
        const bounds=L.latLngBounds(group.map(item=>item.ll));
        // Always advance at least one zoom level, even for coincident coordinates.
        const target=Math.min(16,Math.max(map.getZoom()+1,map.getBoundsZoom(bounds,false,L.point(100,100))));
        map.setView(bounds.getCenter(),target,{animate:true});
      });
      marker.addTo(clusterLayer);
    });
  }

  function scheduleClusters() {
    if (scheduled) return;
    scheduled=true;
    requestAnimationFrame(updateClusters);
  }

  function addMapControls(map) {
    L.control.scale({position:"bottomleft",imperial:false}).addTo(map);
    const legend = L.control({position:"bottomright"});
    legend.onAdd = () => {
      const el = L.DomUtil.create("div","bp-map-legend");
      el.innerHTML='<strong>Legenda do mapa</strong><div><span class="bp-legend-terminal">T</span> Terminal</div><div><span class="bp-legend-cluster">8</span> Grupo de pontos próximos</div><div><span class="bp-legend-dot"></span> Ponto de ônibus</div>';
      L.DomEvent.disableClickPropagation(el);
      return el;
    };
    legend.addTo(map);
    const home = L.control({position:"topleft"});
    home.onAdd = () => {
      const el=L.DomUtil.create("div","leaflet-bar");
      const link=L.DomUtil.create("a","",el);
      link.href="#"; link.title="Voltar à visão geral de São Carlos"; link.setAttribute("aria-label",link.title);
      link.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>';
      link.style.display="grid";link.style.placeItems="center";
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.on(link,"click",event=>{L.DomEvent.preventDefault(event);map.setView(BUS_DATA.center,BUS_DATA.zoom);});
      return el;
    };
    home.addTo(map);
  }

  const renderOriginal=MapManager.renderMarkers;
  MapManager.renderMarkers=function() {
    renderOriginal.call(this);
    if (initialized) return;
    initialized=true;
    clusterLayer=L.layerGroup().addTo(state.map);
    state.markers.forEach((marker,id)=>{
      marker.on("add remove popupopen popupclose",scheduleClusters);
      const point=getPointById(id);
      if (point?.type==="terminal") marker.bindTooltip(escapeHtml(point.name),{permanent:true,direction:"right",offset:[13,0],className:"bp-terminal-label",opacity:1});
    });
    state.map.on("zoomend moveend resize",scheduleClusters);
    addMapControls(state.map);
    const extra=BUS_DATA.points.filter(point=>point.type==="osm_stop");
    const linked=extra.filter(point=>(point.lines||[]).length);
    const count=document.getElementById("bpStopCount");
    const linkedCount=document.getElementById("bpLinkedCount");
    if(count)count.textContent=String(extra.length);
    if(linkedCount)linkedCount.textContent=String(linked.length);
    scheduleClusters();
  };
})();

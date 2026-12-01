(() => {
  "use strict";
  const internals = window.BusPassInternals;
  if (!internals || !window.L) return;
  const { state, MapManager, getPointById, escapeHtml } = internals;
  let initialized = false;
  const bus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18v3m8-3v3M8 15h.01M16 15h.01M3 8v4m18-4v4M9 6h6"/></svg>';

  MapManager.createMarkerIcon = function(point) {
    const terminal = point.type === "terminal";
    return L.divIcon({
      className: "bp-map-marker",
      html: terminal ? '<div class="bp-terminal-marker">' + bus + '</div>' : '<div class="bp-stop-marker">' + bus + '</div>',
      iconSize: terminal ? [32,32] : [24,24],
      iconAnchor: terminal ? [16,16] : [12,12],
      popupAnchor: terminal ? [0,-15] : [0,-12]
    });
  };

  function addMapControls(map) {
    L.control.scale({position:"bottomleft",imperial:false}).addTo(map);
    const legend = L.control({position:"bottomright"});
    legend.onAdd = () => {
      const el = L.DomUtil.create("div","bp-map-legend");
      el.innerHTML='<strong>Legenda do mapa</strong><div><span class="bp-legend-terminal">T</span> Terminal</div><div><span class="bp-legend-dot">' + bus + '</span> Ponto de ônibus</div>';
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
    state.markers.forEach((marker,id)=>{
      const point=getPointById(id);
      if (point?.type==="terminal") marker.bindTooltip(escapeHtml(point.name),{permanent:true,direction:"right",offset:[13,0],className:"bp-terminal-label",opacity:1});
    });
    addMapControls(state.map);
  };
})();

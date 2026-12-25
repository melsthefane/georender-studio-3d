def classFactory(iface):
    from .plugin import GeoRenderConnector
    return GeoRenderConnector(iface)

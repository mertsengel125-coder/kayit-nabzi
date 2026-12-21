import React from 'react';
import {PanelPlugin} from '@grafana/data';
function CorePanel(){
  return <div style={{padding:32}}><h2>Kayıt Nabzı</h2><p>Developed by Arif Mert Şengel</p></div>;
}
export const plugin=new PanelPlugin(CorePanel);

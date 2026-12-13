# Converte il modello dei volti YuNet (ONNX) nel formato semplice che usa Menabò:
# un elenco di passi in JSON e i pesi in float32 in un file .bin.
#   python3 strumenti/converti-yunet.py face_detection_yunet_2023mar.onnx modelli/yunet-2023mar
# Il file ONNX viene da https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet
# (licenza MIT, vedi modelli/licenze/yunet.txt). Serve il pacchetto Python «onnx».
import json
import sys

import numpy as np
import onnx
from onnx import numpy_helper

m = onnx.load(sys.argv[1])
pesi = {t.name: numpy_helper.to_array(t) for t in m.graph.initializer}
blob = bytearray()
passi = []


def metti(a):
    inizio = len(blob) // 4
    blob.extend(np.ascontiguousarray(a, dtype=np.float32).tobytes())
    return [inizio, int(a.size)]


trasposti = {}
for n in m.graph.node:
    at = {a.name: onnx.helper.get_attribute_value(a) for a in n.attribute}
    if n.op_type == 'Conv':
        w, b = pesi[n.input[1]], pesi[n.input[2]]
        assert at['strides'][0] == at['strides'][1] and len(set(at['pads'])) == 1 and at['kernel_shape'][0] == at['kernel_shape'][1]
        passi.append({'op': 'conv', 'in': n.input[0], 'out': n.output[0], 'co': int(w.shape[0]), 'ci': int(w.shape[1]),
                      'k': int(w.shape[2]), 's': at['strides'][0], 'p': at['pads'][0], 'g': at['group'], 'w': metti(w), 'b': metti(b)})
    elif n.op_type == 'Relu':
        passi.append({'op': 'relu', 'in': n.input[0], 'out': n.output[0]})
    elif n.op_type == 'MaxPool':
        assert at['kernel_shape'] == [2, 2] and at['strides'] == [2, 2]
        passi.append({'op': 'max2', 'in': n.input[0], 'out': n.output[0]})
    elif n.op_type == 'Resize':
        assert at['mode'] == b'nearest' or at['mode'] == 'nearest'
        passi.append({'op': 'su2', 'in': n.input[0], 'out': n.output[0]})
    elif n.op_type == 'Add':
        passi.append({'op': 'add', 'in': n.input[0], 'in2': n.input[1], 'out': n.output[0]})
    elif n.op_type == 'Transpose':
        trasposti[n.output[0]] = n.input[0]
    elif n.op_type not in ('Reshape', 'Sigmoid'):
        raise SystemExit('passo sconosciuto: ' + n.op_type)

# Le uscite: le ultime convoluzioni, prima di Transpose, Reshape e Sigmoid (che Menabò fa da sé)
teste = {}
for n in m.graph.node:
    if n.op_type == 'Reshape':
        teste[n.output[0]] = trasposti[n.input[0]]
for n in m.graph.node:
    if n.op_type == 'Sigmoid':
        teste[n.output[0]] = teste.pop(n.input[0])
json.dump({'nome': 'YuNet 2023mar', 'ingresso': m.graph.input[0].name, 'passi': passi, 'teste': teste},
          open(sys.argv[2] + '.json', 'w'), separators=(',', ':'))
open(sys.argv[2] + '.bin', 'wb').write(blob)
print(len(passi), 'passi,', len(blob), 'byte di pesi')

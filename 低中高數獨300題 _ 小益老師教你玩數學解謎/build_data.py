import sys
import pypdf
import json
import re

sys.stdout.reconfigure(encoding='utf-8')

def calculate_difficulty(grade, puzzle_id):
    if grade == 'low':
        base = 1
    elif grade == 'medium':
        base = 2
    else:
        base = 3
        
    progression = int((puzzle_id - 1) / 34) # 0, 1, or 2
    stars = min(5, max(1, base + progression))
    return '★' * stars + '☆' * (5 - stars)

def parse_pdf_pair(q_path, a_path, grade, grid_size, block_rows, block_cols):
    reader_q = pypdf.PdfReader(q_path)
    reader_a = pypdf.PdfReader(a_path)
    
    puzzles = []
    
    for page_num in range(len(reader_q.pages)):
        q_page = reader_q.pages[page_num]
        a_page = reader_a.pages[page_num]
        
        q_elements = []
        def v_q(text, cm, tm, fontDict, fontSize):
            t = text.strip()
            if t:
                q_elements.append({'text': t, 'x': round(tm[4], 1), 'y': round(tm[5], 1)})
        q_page.extract_text(visitor_text=v_q)
        
        a_elements = []
        def v_a(text, cm, tm, fontDict, fontSize):
            t = text.strip()
            if t:
                a_elements.append({'text': t, 'x': round(tm[4], 1), 'y': round(tm[5], 1)})
        a_page.extract_text(visitor_text=v_a)
        
        q_digits = [e for e in q_elements if e['y'] > 200 and e['y'] < 700 and e['text'].isdigit()]
        a_digits = [e for e in a_elements if e['y'] > 200 and e['y'] < 700 and e['text'].isdigit()]
        
        y_coords_a = sorted(list(set(e['y'] for e in a_digits)), reverse=True)
        x_coords_a = sorted(list(set(e['x'] for e in a_digits)))
        
        if len(y_coords_a) != grid_size or len(x_coords_a) != grid_size:
            print(f'Warning: Grade {grade} Page {page_num+1} grid coords mismatch: rows {len(y_coords_a)}, cols {len(x_coords_a)}')
            continue
            
        solution = [[0]*grid_size for _ in range(grid_size)]
        for e in a_digits:
            r = y_coords_a.index(e['y'])
            c = x_coords_a.index(e['x'])
            solution[r][c] = int(e['text'])
            
        initial = [[0]*grid_size for _ in range(grid_size)]
        for e in q_digits:
            r = min(range(grid_size), key=lambda idx: abs(y_coords_a[idx] - e['y']))
            c = min(range(grid_size), key=lambda idx: abs(x_coords_a[idx] - e['x']))
            initial[r][c] = int(e['text'])
            
        q_lines = [l.strip() for l in q_page.extract_text().split('\n') if l.strip()]
        tip = q_lines[-1] if q_lines else ''
            
        puzzle_id = page_num + 1
        diff = calculate_difficulty(grade, puzzle_id)
            
        puzzles.append({
            'id': puzzle_id,
            'grade': grade,
            'gridSize': grid_size,
            'blockRows': block_rows,
            'blockCols': block_cols,
            'initial': initial,
            'solution': solution,
            'difficulty': diff,
            'tip': tip
        })
        
    print(f'Parsed {len(puzzles)} puzzles for grade {grade}.')
    return puzzles

low = parse_pdf_pair('低年級數獨100題_題目版.pdf', '低年級數獨100題_答案版.pdf', 'low', 4, 2, 2)
mid = parse_pdf_pair('中年級數獨100題_題目版.pdf', '中年級數獨100題_答案版.pdf', 'medium', 6, 2, 3)
high = parse_pdf_pair('高年級數獨100題_題目版.pdf', '高年級數獨100題_答案版.pdf', 'high', 9, 3, 3)

all_puzzles = {
    'low': low,
    'medium': mid,
    'high': high
}

with open('puzzles.js', 'w', encoding='utf-8') as f:
    f.write('const SUDOKU_DATA = ')
    json.dump(all_puzzles, f, ensure_ascii=False, indent=2)
    f.write(';\n')

print('Successfully re-generated puzzles.js with progressive difficulty stars!')

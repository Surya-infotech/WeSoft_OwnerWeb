import { useMemo } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

const PolicyEditor = ({
    value,
    onChange,
    disabled = false,
    translations = {}
}) => {
    const modules = useMemo(() => ({
        toolbar: [
            ['bold', 'italic', 'underline', 'strike'],
            [{ 'list': 'ordered' }, { 'list': 'bullet' }],
            [{ 'color': [] }, { 'background': [] }],
            [{ 'align': [] }],
            ['link', 'blockquote', 'code-block'],
            ['clean']
        ]
    }), []);

    const formats = [
        'header',
        'bold', 'italic', 'underline', 'strike',
        'list',
        'color', 'background',
        'align',
        'link', 'blockquote', 'code-block'
    ];

    return (
        <div className="policy-editor-wrapper">
            <div className={`quill-container ${disabled ? 'disabled' : ''}`}>
                <ReactQuill
                    theme="snow"
                    value={value || ''}
                    onChange={onChange}
                    modules={modules}
                    formats={formats}
                    readOnly={disabled}
                    placeholder={translations.policyeditorplaceholder}
                />
            </div>
        </div>
    );
};

export default PolicyEditor;